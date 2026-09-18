from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.db.models import F, Sum, Count, Avg, FloatField, ExpressionWrapper, Value, Q
from django.db.models.functions import Cast, Radians, Sin, Cos, ASin, Sqrt
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from math import radians, sin, cos, sqrt, atan2
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.permissions import IsAuthenticated
from decouple import config
import uuid
import json
import requests
from django.conf import settings
import logging
logger = logging.getLogger(__name__)
from django.views.decorators.csrf import csrf_exempt
from django.shortcuts import get_object_or_404
from django.http import JsonResponse, HttpResponse
from django.utils import timezone

from ..models import Compte, Client, Prestataire, Service, Reservation, Paiement, Evaluation, Categorie, Atelier, Message, Notification, DemandeRetrait, AbonnementSouscription, FCMDevice, Signalement, Favori
from ..serializers import (
    CompteSerializer, CompteUpdateSerializer, RegisterClientSerializer, RegisterPrestataireSerializer,
    ServiceSerializer, ReservationSerializer, PaiementSerializer,
    EvaluationSerializer, CategorieSerializer, AtelierSerializer, PrestataireSerializer,
    MessageSerializer, NotificationSerializer, DemandeRetraitSerializer, SignalementSerializer, FavoriSerializer
)
from ..utils_notifications import create_notification, send_notification_ws, send_fcm_push
from .helpers import (
    expirer_abonnement_si_necessaire,
    expirer_abonnement_client_si_necessaire,
    get_souscription_valide,
    enregistrer_paiement_abonnement,
    liberer_fonds_escrow,
    LoginRateThrottle,
    ChatbotRateThrottle
)

class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    @action(detail=False, methods=['post'])
    def lire_tout(self, request):
        self.get_queryset().update(lue=True)
        return Response({'ok': True})

    @action(detail=False, methods=['post'])
    def supprimer_tout(self, request):
        qs = self.get_queryset()
        deleted, _ = qs.delete()
        return Response({'ok': True, 'deleted': deleted})

    @action(detail=False, methods=['post'])
    def supprimer_un(self, request):
        notif_id = request.data.get('id')
        if not notif_id:
            return Response({'error': 'Champ id requis'}, status=400)

        notif = self.get_queryset().filter(id=notif_id).first()
        if not notif:
            return Response({'error': 'Notification introuvable'}, status=404)

        notif.delete()
        return Response({'ok': True, 'deleted': 1})


class FCMViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['post'], url_path='register')
    def register_device(self, request):
        token = request.data.get('token')
        device_type = request.data.get('device_type')
        if not token:
            return Response({'error': 'Token est obligatoire'}, status=400)

        # Register or update the device token
        device, created = FCMDevice.objects.get_or_create(
            token=token,
            defaults={'user': request.user, 'device_type': device_type}
        )
        if not created:
            device.user = request.user
            device.device_type = device_type
            device.save()

        return Response({'success': True, 'message': 'Appareil enregistré avec succès.'})


# ── Atelier ──────────────────────────────────────────────────────
