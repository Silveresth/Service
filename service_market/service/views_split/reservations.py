from rest_framework import viewsets, permissions, status, serializers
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
from ..utils import reference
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
from ..serializers import apercu_message
from ..utils_notifications import create_notification, send_notification_ws, send_fcm_push
from ..taches import lancer
from .helpers import (
    expirer_abonnement_si_necessaire,
    expirer_abonnement_client_si_necessaire,
    get_souscription_valide,
    enregistrer_paiement_abonnement,
    liberer_fonds_escrow,
    LoginRateThrottle,
    ChatbotRateThrottle,
    AppelRateThrottle,
)

class ReservationViewSet(viewsets.ModelViewSet):
    serializer_class = ReservationSerializer
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=True, methods=['post'], url_path='update-live-location')
    def update_live_location(self, request, pk=None):
        reservation = self.get_object()
        lat = request.data.get('latitude')
        lon = request.data.get('longitude')
        if lat is not None and lon is not None:
            reservation.latitude_live = lat
            reservation.longitude_live = lon
            reservation.save(update_fields=['latitude_live', 'longitude_live'])
            return Response({'status': 'Location updated successfully'})
        return Response({'error': 'latitude and longitude are required'}, status=400)

    @action(detail=True, methods=['get'], url_path='live-location')
    def get_live_location(self, request, pk=None):
        reservation = self.get_object()
        return Response({
            'id': reservation.id,
            'latitude_live': reservation.latitude_live,
            'longitude_live': reservation.longitude_live,
            'client_se_deplace': reservation.client_se_deplace,
            'statut': reservation.statut
        })

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.is_superuser or getattr(user, 'type_compte', None) == 'admin':
            return Reservation.objects.all().select_related('service__prestataire__user', 'client__user', 'paiement').prefetch_related('messages', 'service__prestataire__ateliers')

        if user.type_compte == 'prestataire':
            prestataire = Prestataire.objects.select_related('user').get(user=user)
            return Reservation.objects.filter(
                service__prestataire=prestataire
            ).select_related('service__prestataire__user', 'client__user', 'paiement').prefetch_related('messages', 'service__prestataire__ateliers')
        try:
            client = Client.objects.select_related('user').get(user=user)
            return Reservation.objects.filter(
                client=client
            ).select_related('service__prestataire__user', 'client__user', 'paiement').prefetch_related('messages', 'service__prestataire__services', 'service__prestataire__ateliers')
        except Client.DoesNotExist:
            return Reservation.objects.none()

    def get_object(self):
        queryset = self.filter_queryset(self.get_queryset())
        obj = super(ReservationViewSet, self).get_object()
        user = self.request.user
        # STRICT ownership check — tied strictly to current type_compte to prevent
        # a dual-profile user (client who also became prestataire) from managing
        # reservations from the wrong role.
        current_role = getattr(user, 'type_compte', 'client')
        is_admin = user.is_staff or user.is_superuser or current_role == 'admin'
        is_client_owner = (
            current_role == 'client'
            and hasattr(user, 'client_profile')
            and obj.client.user == user
        )
        is_prestataire_owner = (
            current_role == 'prestataire'
            and hasattr(user, 'prestataire_profile')
            and obj.service.prestataire.user == user
        )
        if not (is_client_owner or is_prestataire_owner or is_admin):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Accès refusé à cette réservation')
        return obj




    def perform_create(self, serializer):
        from rest_framework import serializers
        from rest_framework.exceptions import PermissionDenied
        from django.utils import timezone

        if getattr(self.request.user, 'type_compte', '') != 'client':
            raise PermissionDenied('Passez en mode client pour réserver un service.')

        client, created = Client.objects.get_or_create(user=self.request.user)
        if created:
            logger.info(f"Created missing Client profile for user {self.request.user.username}")
            
        client = expirer_abonnement_client_si_necessaire(client)
        
        # 1. Enforce client daily reservation limit
        today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
        client_limit = 10 if client.type_abonnement == 'drive' else 2
        
        client_today_count = Reservation.objects.filter(client=client, date_res__gte=today_start).count()
        if client_today_count >= client_limit:
            raise serializers.ValidationError({
                'error': "Vous devez vous abonner pour pouvoir faire plus de réservations."
            })
            
        # 2. Enforce prestataire daily reservation limit
        service = serializer.validated_data.get('service')
        if service:
            prestataire = service.prestataire
            prestataire = expirer_abonnement_si_necessaire(prestataire)
            
            if prestataire.type_abonnement == 'prestige':
                prest_limit = 1000  # Virtual unlimited
            elif prestataire.type_abonnement == 'pro':
                prest_limit = 10
            else:
                prest_limit = 3
                
            prest_today_count = Reservation.objects.filter(service__prestataire=prestataire, date_res__gte=today_start).count()
            if prest_today_count >= prest_limit:
                raise serializers.ValidationError({
                    'error': f"Ce prestataire a atteint sa limite de réservations pour aujourd'hui ({prest_limit} réservations max)."
                })
                
        # Le prix est fixé ensuite par le prestataire (fixer_prix), jamais par le client
        reservation = serializer.save(client=client, montant=0, statut='en_attente')

        # Send native FCM push notification to the provider on new booking
        try:
            prestataire_user = reservation.service.prestataire.user
            client_name = self.request.user.get_full_name() or self.request.user.username
            service_name = reservation.service.nom
            lancer(  # en arrière-plan : ne ralentit plus la création de la réservation
                send_fcm_push,
                user=prestataire_user,
                title="Nouvelle réservation !",
                body=f"{client_name} vient de réserver votre service « {service_name} ».",
                data={
                    'type': 'reservation',
                    'reservation_id': str(reservation.id),
                    'url': f'/prestataire/reservations/{reservation.id}'
                }
            )
        except Exception as e:
            logger.error(f"FCM push failed for new reservation #{reservation.id}: {e}")


    def _annuler(self, instance, auteur, message_autre_partie, destinataire):
        """Annulation. Si le client a déjà payé par Mobile Money (fonds en
        séquestre), on n'annule pas silencieusement : la réservation passe en
        litige pour que l'administration rembourse le client."""
        paiement = instance.paiement
        deja_paye = (
            paiement is not None and paiement.statut == 'confirme'
            and not paiement.fonds_liberes and str(paiement.methode).lower() != 'cash'
        )
        if deja_paye:
            instance.statut = 'en_litige'
            instance.litige_motif = "Annulation après paiement — remboursement à traiter"
            instance.litige_auteur = auteur
            instance.date_litige = timezone.now()
            instance.save()
            from ..models import Administrateur
            for admin_profile in Administrateur.objects.select_related('user'):
                create_notification(admin_profile.user,
                                    f"Résa {reference('RES', instance.pk)} annulée après paiement : remboursement du client à traiter.",
                                    'paiement')
            create_notification(destinataire,
                                f"La réservation '{instance.service.nom}' a été annulée après paiement. "
                                "L'administration traite le remboursement.", 'reservation')
        else:
            instance.statut = 'annulee'
            instance.save()
            create_notification(destinataire, message_autre_partie, 'reservation')
        return Response(ReservationSerializer(instance, context={'request': self.request}).data)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        new_data = request.data.copy()
        new_statut = new_data.pop('statut', None)

        user = self.request.user
        current_role = getattr(user, 'type_compte', 'client')
        # STRICT role-based ownership — user must be in the matching mode
        is_client_owner = (
            current_role == 'client'
            and hasattr(user, 'client_profile')
            and instance.client.user == user
        )
        is_prestataire_owner = (
            current_role == 'prestataire'
            and hasattr(user, 'prestataire_profile')
            and instance.service.prestataire.user == user
        )

        if user.is_staff:
            # Staff can do anything
            if new_statut:
                instance.statut = new_statut
                instance.save()
                return Response(ReservationSerializer(instance).data)
            return super().update(request, *args, **kwargs)

        if not (is_client_owner or is_prestataire_owner):
            return Response({'error': 'Permission refusée — vous n\'êtes pas dans le bon mode'}, status=403)

        # Status transitions
        if new_statut:
            if is_client_owner:
                if instance.statut in ['en_attente', 'en_attente_paiement', 'confirmee'] and new_statut == 'annulee':
                    return self._annuler(
                        instance, 'client',
                        f"Le client {user.username} a annulé la réservation '{instance.service.nom}'.",
                        instance.service.prestataire.user,
                    )
                elif instance.statut in ['confirmee', 'en_cours'] and new_statut == 'terminee':
                    if not (instance.prix_fixe or float(instance.montant) > 0):
                        return Response({'error': "Vous ne pouvez pas marquer cette prestation comme terminée tant que le prix n'a pas été fixé."}, status=400)
                    if str(instance.moyen_paiement).lower() in ['cash', 'espèces', 'espece', 'especes', 'espèces', 'especes']:
                        return Response({'error': "Pour les paiements en espèces, seul le prestataire peut marquer la prestation comme terminée."}, status=403)
                    instance.statut = 'terminee'
                    instance.save()
                    liberer_fonds_escrow(instance)
                    create_notification(
                        instance.service.prestataire.user,
                        f"Le client {user.username} a marqué la réservation '{instance.service.nom}' comme terminée. Les fonds ont été crédités sur votre solde.",
                        'reservation'
                    )
                    return Response(ReservationSerializer(instance).data)
                elif instance.statut == 'confirmee' and new_statut == 'en_cours' and instance.client_se_deplace:
                    instance.statut = 'en_cours'
                    instance.save()
                    create_notification(
                        instance.service.prestataire.user,
                        f"Le client a démarré son déplacement pour '{instance.service.nom}'.",
                        'reservation'
                    )
                    return Response(ReservationSerializer(instance).data)
                else:
                    return Response({'error': "Transition de statut non autorisée pour les clients"}, status=403)

            elif is_prestataire_owner:
                if instance.statut == 'en_attente' and new_statut == 'en_attente_paiement':
                    instance.statut = 'en_attente_paiement'
                    instance.confirmation = True
                    instance.save()
                    create_notification(
                        instance.client.user,
                        f"Votre réservation pour '{instance.service.nom}' a été confirmée par le prestataire. Procédez au paiement.",
                        'reservation'
                    )
                    return Response(ReservationSerializer(instance).data)
                elif instance.statut == 'en_attente' and new_statut in ['annulee', 'refusee']:
                    instance.statut = new_statut
                    instance.save()
                    create_notification(
                        instance.client.user,
                        f"Votre réservation pour '{instance.service.nom}' a été refusée par le prestataire.",
                        'reservation'
                    )
                    return Response(ReservationSerializer(instance).data)
                elif instance.statut == 'confirmee' and new_statut == 'en_cours':
                    instance.statut = 'en_cours'
                    instance.save()
                    create_notification(
                        instance.client.user,
                        f"Le prestataire a démarré l'intervention pour '{instance.service.nom}'.",
                        'reservation'
                    )
                    return Response(ReservationSerializer(instance).data)
                elif instance.statut in ['en_attente_paiement', 'confirmee', 'en_cours'] and new_statut == 'terminee':
                    if not (instance.prix_fixe or float(instance.montant) > 0):
                        return Response({'error': "Vous ne pouvez pas marquer cette prestation comme terminée tant que le prix n'a pas été fixé."}, status=400)
                    if str(instance.moyen_paiement).lower() not in ['cash', 'espèces', 'espece', 'especes', 'espèces', 'especes']:
                        return Response({'error': "Transition non autorisée. Pour les modes de paiement en ligne, seul le client peut marquer la prestation comme terminée."}, status=403)
                    instance.statut = 'terminee'
                    instance.save()
                    liberer_fonds_escrow(instance)
                    create_notification(
                        instance.client.user,
                        f"Le prestataire a marqué l'intervention pour '{instance.service.nom}' comme terminée (Paiement en espèces).",
                        'reservation'
                    )
                    return Response(ReservationSerializer(instance).data)
                elif new_statut == 'annulee' and instance.statut in ['en_attente', 'en_attente_paiement', 'confirmee', 'en_cours']:
                    return self._annuler(
                        instance, 'prestataire',
                        f"Le prestataire a annulé la réservation pour '{instance.service.nom}'.",
                        instance.client.user,
                    )
                else:
                    return Response({'error': "Transition de statut non autorisée pour les prestataires"}, status=403)

        # SÉCURITÉ : aucune autre modification directe (prix, lieu, paiement…)
        # n'est autorisée hors administrateurs ; tout passe par les actions dédiées.
        return Response({'error': 'Seuls les changements de statut sont autorisés via cette API'}, status=400)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        user = request.user
        current_role = getattr(user, 'type_compte', 'client')
        is_owner_client = (
            current_role == 'client'
            and hasattr(user, 'client_profile')
            and instance.client.user == user
        )
        is_owner_prestataire = (
            current_role == 'prestataire'
            and hasattr(user, 'prestataire_profile')
            and instance.service.prestataire.user == user
        )
        if not (is_owner_client or is_owner_prestataire or user.is_staff):
            return Response({'error': 'Vous ne pouvez pas supprimer cette réservation'}, status=403)
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def reserver(self, request):
      """Créer une réservation (étape 1: date, lieu, notes)"""
      service_id = request.data.get('service_id')
      date_debut = request.data.get('date_debut')
      lieu = request.data.get('lieu', '')
      latitude = request.data.get('latitude')
      longitude = request.data.get('longitude')
      notes = request.data.get('notes', '')
      moyen_paiement = request.data.get('moyen_paiement', 'Mobile Money')
      type_demande = request.data.get('type_demande', 'planifiee')
      client_se_deplace_raw = request.data.get('client_se_deplace', 'false')
      client_se_deplace = client_se_deplace_raw in [True, 'true', 'True', 1, '1']

      if getattr(request.user, 'type_compte', '') != 'client':
          return Response({'error': 'Passez en mode client pour réserver un service.'}, status=403)

      # Validation des fichiers joints (type et taille)
      from ..utils import fichier_media_valide
      photos_envoyees = request.FILES.getlist('photos') or [request.FILES.get(f'photo_{i}') for i in range(1, 6)]
      if not all(fichier_media_valide(p, ['image']) for p in photos_envoyees if p):
          return Response({'error': 'Photo invalide (image de 10 Mo maximum).'}, status=400)
      if not fichier_media_valide(request.FILES.get('video'), ['video']):
          return Response({'error': 'Vidéo invalide (50 Mo maximum).'}, status=400)
      if not fichier_media_valide(request.FILES.get('note_vocale') or request.FILES.get('audio'), ['audio', 'video']):
          return Response({'error': 'Note vocale invalide (15 Mo maximum).'}, status=400)

      client, created = Client.objects.get_or_create(user=request.user)
      if created:
          logger.info(f"Created missing Client profile for user {request.user.username}")

      # Enforce client daily reservation limit
      from django.utils import timezone
      today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
      
      client = expirer_abonnement_client_si_necessaire(client)
      client_limit = 10 if client.type_abonnement == 'drive' else 2
      client_today_count = Reservation.objects.filter(client=client, date_res__gte=today_start).count()
      if client_today_count >= client_limit:
          return Response(
              {'error': 'Vous devez vous abonner pour pouvoir faire plus de réservations.'},
              status=403
          )
      
      # Enforce prestataire daily reservation limit
      service = get_object_or_404(Service, id=service_id)
      prestataire = service.prestataire
      prestataire = expirer_abonnement_si_necessaire(prestataire)
      if prestataire.type_abonnement == 'prestige':
          prest_limit = 1000
      elif prestataire.type_abonnement == 'pro':
          prest_limit = 10
      else:
          prest_limit = 3
      prest_today_count = Reservation.objects.filter(service__prestataire=prestataire, date_res__gte=today_start).count()
      if prest_today_count >= prest_limit:
          return Response(
              {'error': f"Ce prestataire a atteint sa limite de réservations pour aujourd'hui ({prest_limit} réservations max). Essayez un autre artisan."},
              status=403
          )

      reservation = Reservation.objects.create(
          service=service,
          client=client,
          montant=0,
          statut='en_attente',
          type_demande=type_demande,
          client_se_deplace=client_se_deplace,
          date_debut=date_debut or None,
          lieu=lieu,
          latitude=latitude,
          longitude=longitude,
          notes=notes,
          moyen_paiement=moyen_paiement,
      )

      # Sauvegarder les fichiers médias joints
      # Handle photo uploads - support both 'photos' (array) and 'photo_1'..'photo_5' (individual)
      photos_list = request.FILES.getlist('photos')
      if photos_list:
          for i, photo in enumerate(photos_list[:5], 1):
              setattr(reservation, f'photo_{i}', photo)
      else:
          for i in range(1, 6):
              photo = request.FILES.get(f'photo_{i}')
              if photo:
                  setattr(reservation, f'photo_{i}', photo)
      if request.FILES.get('video'):
          reservation.video = request.FILES['video']
      if request.FILES.get('note_vocale'):
          reservation.audio = request.FILES['note_vocale']
      elif request.FILES.get('audio'):
          reservation.audio = request.FILES['audio']
      reservation.save()

      return Response({
          'id': reservation.id,
          'service': service.nom,
          'montant': reservation.montant,
          'statut': reservation.statut,
          'type_demande': reservation.type_demande,
          'client_se_deplace': reservation.client_se_deplace,
          'date_debut': reservation.date_debut,
          'lieu': reservation.lieu,
          'latitude': reservation.latitude,
          'longitude': reservation.longitude,
          'moyen_paiement': reservation.moyen_paiement,
          'message': 'Réservation créée avec succès — en attente de confirmation par le prestataire'
      }, status=201)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def confirmer(self, request, pk=None):
        reservation = self.get_object()
        
        try:
            prestataire = request.user.prestataire_profile
        except Exception:
            return Response({'error': 'Seul le prestataire peut confirmer cette réservation'}, status=403)
            
        if reservation.service.prestataire != prestataire:
            return Response({'error': 'Vous n\'êtes pas le prestataire de ce service'}, status=403)
            
        if reservation.statut != 'en_attente':
            return Response({'error': 'La réservation n\'est pas en attente de confirmation'}, status=400)
            
        reservation.confirmation = True
        # La confirmation prestataire passe toujours à 'confirmee'.
        # Cela débloque le chat immédiatement.
        # Le passage à 'en_attente_paiement' est déclenché par le client
        # lors du paiement, indépendamment du moyen de paiement.
        reservation.statut = 'confirmee'
        message_notif = f"Votre réservation pour '{reservation.service.nom}' a été confirmée par le prestataire. Vous pouvez maintenant discuter via le chat."
            
        reservation.save()
        
        create_notification(
            reservation.client.user,
            message_notif,
            'reservation'
        )
        
        return Response(ReservationSerializer(reservation).data)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def proposer_creneau(self, request, pk=None):
        reservation = self.get_object()
        
        try:
            prestataire = request.user.prestataire_profile
        except Exception:
            return Response({'error': 'Seul le prestataire peut proposer un créneau'}, status=403)
            
        if reservation.service.prestataire != prestataire:
            return Response({'error': 'Vous n\'êtes pas le prestataire de ce service'}, status=403)

        date_debut = request.data.get('date_debut')
        if not date_debut:
            return Response({'error': 'Veuillez préciser le nouveau créneau'}, status=400)
        
        reservation.date_debut = date_debut
        reservation.save()
        
        create_notification(
            reservation.client.user,
            f"Le prestataire '{reservation.service.prestataire.user.username}' propose un nouveau créneau pour votre réservation : {date_debut}.",
            'reservation'
        )
        return Response(ReservationSerializer(reservation).data)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def fixer_prix(self, request, pk=None):
        reservation = self.get_object()
        
        try:
            prestataire = request.user.prestataire_profile
        except Exception:
            return Response({'error': 'Seul le prestataire peut fixer le prix'}, status=403)
            
        if reservation.service.prestataire != prestataire:
            return Response({'error': 'Vous n\'êtes pas le prestataire de ce service'}, status=403)
            
        if not reservation.confirmation:
            return Response({'error': 'Vous devez d\'abord confirmer la réservation'}, status=400)
            
        if reservation.prix_fixe:
            return Response({'error': 'Le prix a déjà été fixé'}, status=400)
            
        from ..utils import valider_montant_fcfa
        montant = valider_montant_fcfa(request.data.get('montant'))
        if montant is None:
            return Response({'error': 'Montant invalide (nombre entier entre 100 et 2 000 000 FCFA).'}, status=400)

        reservation.montant = montant
        reservation.prix_fixe = True
        reservation.statut = 'en_attente_paiement'
        reservation.save()
        
        create_notification(
            reservation.client.user,
            f"Le prestataire a fixé le prix final de la prestation '{reservation.service.nom}' à {int(montant)} FCFA. Vous pouvez maintenant payer.",
            'reservation'
        )
        
        return Response(ReservationSerializer(reservation).data)

    @action(detail=True, methods=['get', 'post'], permission_classes=[permissions.IsAuthenticated])
    def messages(self, request, pk=None):
        """GET: liste des messages d'une réservation. POST: envoyer un message."""
        reservation = self.get_object()

        # Vérifier que l'utilisateur est client ou prestataire de cette réservation
        is_client = False
        try:
            client = Client.objects.get(user=request.user)
            is_client = reservation.client == client
        except Client.DoesNotExist:
            pass
        # Profil prestataire : related_name 'prestataire_profile' sur Compte.
        is_prestataire = hasattr(request.user, 'prestataire_profile') and reservation.service.prestataire.user == request.user

        if not (is_client or is_prestataire or request.user.is_staff or request.user.is_superuser or getattr(request.user, 'type_compte', None) == 'admin'):
            return Response({'error': 'Accès refusé'}, status=403)

        # Lecture du chat autorisée quel que soit le statut de la réservation.

        # Chat fermé aux nouveaux messages si la réservation est terminée ou annulée
        if request.method == 'POST' and reservation.statut in ['terminee', 'annulee']:
            return Response({'error': 'Le chat est fermé pour les réservations terminées ou annulées'}, status=400)


        if request.method == 'GET':
            msgs = (Message.objects.filter(reservation=reservation)
                    .select_related('sender', 'reservation', 'reply_to__sender').order_by('id'))
            # Rafraîchissement incrémental : ?apres=<id> ne renvoie que les nouveaux messages
            apres = request.query_params.get('apres')
            if apres and str(apres).isdigit():
                msgs = msgs.filter(id__gt=int(apres))
            # Accusés de lecture : les messages reçus sont marqués lus à l'ouverture
            if is_client or is_prestataire:
                non_lus = Message.objects.filter(reservation=reservation, lu=False).exclude(sender=request.user)
                if non_lus.update(lu=True):
                    try:
                        from channels.layers import get_channel_layer
                        from asgiref.sync import async_to_sync
                        async_to_sync(get_channel_layer().group_send)(
                            f"chat_{reservation.id}", {'type': 'chat_read_receipt', 'reader_id': request.user.id})
                    except Exception:
                        pass
            serializer = MessageSerializer(msgs, many=True, context={'request': request})
            return Response(serializer.data)

        # POST
        contenu = request.data.get('contenu', '')
        audio = request.FILES.get('audio')
        image = request.FILES.get('image')
        
        if not contenu.strip() and not audio and not image:
            return Response({'error': 'Message vide'}, status=400)
        from ..utils import fichier_media_valide
        if not fichier_media_valide(image, ['image', 'video']) or not fichier_media_valide(audio, ['audio', 'video']):
            return Response({'error': 'Fichier non autorisé ou trop volumineux.'}, status=400)
        contenu = contenu[:4000]

        # Réponse à un message : uniquement un message de la même conversation
        reply_to = None
        reply_id = request.data.get('reply_to')
        if reply_id and str(reply_id).isdigit():
            reply_to = Message.objects.filter(pk=int(reply_id), reservation=reservation).first()

        msg = Message.objects.create(
            reservation=reservation,
            sender=request.user,
            contenu=contenu,
            audio=audio,
            image=image,
            reply_to=reply_to,
        )

        # Determine the recipient
        if is_client:
            recipient_user = reservation.service.prestataire.user
        else:
            recipient_user = reservation.client.user

        # Create database notification record
        try:
            from ..models import Notification
            Notification.objects.create(
                user=recipient_user,
                type='chat',
                message=f"Nouveau message de {request.user.username} pour '{reservation.service.nom}'"
            )
        except Exception as e:
            logger.error(f"Failed to create DB notification for message #{msg.id}: {e}")

        # Broadcast to WebSockets (both chat room and recipient's notification listener)
        try:
            from channels.layers import get_channel_layer
            from asgiref.sync import async_to_sync
            channel_layer = get_channel_layer()
            if channel_layer:
                room_group_name = f"chat_{reservation.id}"
                user_group_name = f"user_{recipient_user.id}"

                image_url = request.build_absolute_uri(msg.image.url) if msg.image else None
                audio_url = request.build_absolute_uri(msg.audio.url) if msg.audio else None

                # 1. Chat room message event
                async_to_sync(channel_layer.group_send)(
                    room_group_name,
                    {
                        'type': 'chat_message',
                        'id': msg.id,
                        'message': msg.contenu,
                        'sender': msg.sender.username,
                        'sender_id': msg.sender.id,
                        'timestamp': msg.date_envoi.isoformat(),
                        'client_ref': None,
                        'image_url': image_url,
                        'audio_url': audio_url,
                        'lu': msg.lu,
                        'reponse_a': apercu_message(reply_to),
                    }
                )

                # 2. Recipient notification event (triggers real-time reload on mobile app)
                async_to_sync(channel_layer.group_send)(
                    user_group_name,
                    {
                        'type': 'notification',
                        'message': f"Nouveau message de {request.user.username} pour '{reservation.service.nom}'",
                        'notif_type': 'chat',
                        'level': 'info',
                        'created_at': msg.date_envoi.isoformat(),
                    }
                )
        except Exception as e:
            logger.error(f"Error broadcasting message #{msg.id} to channels: {e}")

        # Notification push à l'autre partie
        try:
            sender = request.user
            sender_name = sender.get_full_name() or sender.username
            if contenu.strip():
                preview = contenu[:60] + ('…' if len(contenu) > 60 else '')
            elif audio:
                preview = 'Message vocal'
            elif image:
                preview = 'Photo'
            else:
                preview = 'Nouveau message'

            lancer(  # en arrière-plan : l'envoi du message n'attend plus Firebase
                send_fcm_push,
                user=recipient_user,
                title=sender_name,
                body=preview,
                data={
                    'type': 'message',
                    'reservation_id': str(reservation.id),
                    'url': f'/chat?reservation={reservation.id}'
                }
            )
        except Exception as e:
            logger.error(f"FCM push failed for message #{msg.id}: {e}")

        return Response(MessageSerializer(msg, context={'request': request}).data, status=201)

    @action(detail=True, methods=['post'], url_path='messages/supprimer', permission_classes=[permissions.IsAuthenticated])
    def supprimer_message(self, request, pk=None):
        """Supprimer pour tout le monde : son propre message, dans l'heure qui suit l'envoi."""
        reservation = self.get_object()
        message_id = request.data.get('message_id')
        if not str(message_id or '').isdigit():
            return Response({'error': 'Message introuvable.'}, status=404)
        msg = Message.objects.filter(pk=int(message_id), reservation=reservation, sender=request.user).first()
        if not msg:
            return Response({'error': 'Vous ne pouvez supprimer que vos propres messages.'}, status=403)
        from datetime import timedelta
        if timezone.now() - msg.date_envoi > timedelta(hours=1):
            return Response({'error': "Un message ne peut plus être supprimé plus d'une heure après son envoi."}, status=400)
        msg.supprime = True
        msg.contenu = ''
        msg.save(update_fields=['supprime', 'contenu'])
        try:
            from channels.layers import get_channel_layer
            from asgiref.sync import async_to_sync
            async_to_sync(get_channel_layer().group_send)(
                f"chat_{reservation.id}", {'type': 'chat_message_deleted', 'id': msg.id})
        except Exception as e:
            logger.error(f"Suppression du message {msg.id} non diffusée : {e}")
        return Response({'ok': True, 'id': msg.id})

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def evaluer(self, request, pk=None):
        """Soumettre une évaluation pour une réservation"""
        reservation = self.get_object()

        client, created = Client.objects.get_or_create(user=request.user)
        if created:
            logger.info(f"Created missing Client profile for {request.user.username} in evaluer")

        if reservation.client != client:
            return Response({'error': 'Vous ne pouvez pas évaluer cette réservation'}, status=403)

        # Évaluation possible uniquement après la fin de la prestation.
        if reservation.statut != 'terminee':
            return Response({'error': 'Vous ne pouvez évaluer qu\'une prestation terminée.'}, status=400)

        if reservation.evaluation:
            return Response({'error': 'Vous avez déjà évalué ce service'}, status=400)

        try:
            note = int(request.data.get('note'))
        except (TypeError, ValueError):
            note = 0
        if note not in range(1, 6):
            return Response({'error': 'Note invalide (1 à 5)'}, status=400)
        commentaire = str(request.data.get('commentaire', ''))[:2000]

        # Paiement en espèces : le client confirme le montant réellement payé
        champs = ['evaluation']
        montant_paye = request.data.get('montant_paye')
        est_especes = str(reservation.moyen_paiement or '').lower() in ('cash', 'espèces', 'especes', 'espece')
        if est_especes and montant_paye not in (None, ''):
            try:
                montant_paye = int(str(montant_paye).replace(' ', ''))
            except (TypeError, ValueError):
                return Response({'error': 'Montant payé invalide.'}, status=400)
            if not (0 < montant_paye <= 5_000_000):
                return Response({'error': 'Montant payé invalide.'}, status=400)
            reservation.montant_declare_client = montant_paye
            champs.append('montant_declare_client')
            prix_fixe = float(reservation.montant or 0)
            ecart = montant_paye - prix_fixe
            if ecart >= max(500, prix_fixe * 0.05):
                reservation.ecart_prix_signale = True
                champs.append('ecart_prix_signale')
                from .helpers import taux_commission
                taux = taux_commission(reservation.service.prestataire)
                manque = round(ecart * taux)
                from django.contrib.auth import get_user_model
                for admin in get_user_model().objects.filter(is_staff=True):
                    create_notification(
                        admin,
                        f"Écart de prix (espèces) sur la réservation {reference('RES', reservation.pk)} : prix déclaré "
                        f"{int(prix_fixe)} FCFA, payé selon le client {montant_paye} FCFA. "
                        f"Commission non perçue estimée : {manque} FCFA.",
                        'paiement')

        evaluation = Evaluation.objects.create(note=note, commentaire=commentaire)
        reservation.evaluation = evaluation
        reservation.save(update_fields=champs)
        return Response({
            'message': 'Évaluation créée',
            'note': note,
            'evaluation_id': evaluation.id
        }, status=201)

    @action(detail=True, methods=['post'], url_path='appel', permission_classes=[permissions.IsAuthenticated],
            throttle_classes=[AppelRateThrottle])
    def appel(self, request, pk=None):
        """Démarre un appel audio interne (WebRTC) avec l'autre partie de la réservation.
        Autorisé seulement après confirmation (aucun numéro n'est jamais divulgué).
        Renvoie la configuration ICE ; sonne chez le destinataire (WebSocket + push)."""
        from ..consumers import APPEL_STATUTS_AUTORISES
        from ..utils import serveurs_ice
        reservation = self.get_object()  # contrôle d'appartenance + rôle actif
        if reservation.statut not in APPEL_STATUTS_AUTORISES:
            return Response({'error': "L'appel est disponible une fois la réservation confirmée."}, status=400)

        user = request.user
        est_client = reservation.client.user_id == user.id
        destinataire = reservation.service.prestataire.user if est_client else reservation.client.user
        nom_appelant = user.get_full_name() or user.username

        if request.data.get('sonner', True) not in (False, 'false', '0', 0):
            try:
                async_to_sync(get_channel_layer().group_send)(f"user_{destinataire.id}", {
                    'type': 'incoming_call',
                    'reservation_id': reservation.id,
                    'caller_name': nom_appelant,
                    'service_nom': reservation.service.nom,
                })
            except Exception as e:
                logger.error(f"Appel résa #{reservation.id} : notification WS impossible : {e}")
            import threading
            threading.Thread(target=send_fcm_push, daemon=True, kwargs={
                'user': destinataire,
                'title': f"Appel de {nom_appelant}",
                'body': f"Au sujet de « {reservation.service.nom} ». Touchez pour répondre.",
                'data': {'type': 'call', 'reservation_id': str(reservation.id), 'caller_name': nom_appelant},
                'appel': True,
            }).start()

        return Response({
            'reservation_id': reservation.id,
            'ice_servers': serveurs_ice(),
            'correspondant': (destinataire.get_full_name() or destinataire.username),
        })

    @action(detail=True, methods=['post'], url_path='appel/refuser', permission_classes=[permissions.IsAuthenticated],
            throttle_classes=[AppelRateThrottle])
    def refuser_appel(self, request, pk=None):
        """Refus d'un appel depuis la notification (sans ouvrir l'app) :
        l'appelant est prévenu immédiatement via la signalisation."""
        reservation = self.get_object()  # contrôle d'appartenance
        try:
            async_to_sync(get_channel_layer().group_send)(f"call_{reservation.id}", {
                'type': 'call_relay', 'sender_channel': None, 'payload': {'type': 'refuse'},
            })
        except Exception as e:
            logger.error(f"Refus d'appel résa #{reservation.id} impossible : {e}")
        return Response({'ok': True})

    @action(detail=True, methods=['post'], url_path='declarer-litige', permission_classes=[permissions.IsAuthenticated])
    def declarer_litige(self, request, pk=None):
        """Déclare un litige sur une réservation confirmée"""
        reservation = self.get_object()
        user = request.user
        
        # Only client or provider of reservation can declare dispute
        is_client = hasattr(user, 'client_profile') and reservation.client.user == user
        is_prestataire = hasattr(user, 'prestataire_profile') and reservation.service.prestataire.user == user
        
        if not (is_client or is_prestataire):
            return Response({'error': 'Accès refusé'}, status=403)
            
        if reservation.statut not in ('confirmee', 'en_cours'):
            return Response({'error': 'Un litige ne peut être déclaré que sur une réservation confirmée ou en cours.'}, status=400)
            
        motif = request.data.get('motif')
        description = request.data.get('description', '')
        
        if not motif:
            return Response({'error': 'Le motif du litige est obligatoire.'}, status=400)
            
        from django.utils import timezone
        reservation.statut = 'en_litige'
        reservation.litige_motif = motif
        reservation.litige_description = description
        reservation.litige_auteur = 'client' if is_client else 'prestataire'
        reservation.date_litige = timezone.now()
        reservation.save()
        
        # Notify other party
        other_party = reservation.service.prestataire.user if is_client else reservation.client.user
        create_notification(
            other_party,
            f"Un litige a été déclaré sur la réservation '{reservation.service.nom}' par l'autre partie. Motif : {motif}.",
            'reservation'
        )
        
        from ..models import Administrateur
        # Notify admins
        for admin_profile in Administrateur.objects.all():
            create_notification(
                admin_profile.user,
                f"LITIGE déclaré sur la Résa {reference('RES', reservation.pk)} par le {'Client' if is_client else 'Prestataire'}.",
                'systeme'
            )
            
        return Response(ReservationSerializer(reservation, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='resoudre-litige', permission_classes=[permissions.IsAdminUser])
    def resoudre_litige(self, request, pk=None):
        """Résout un litige en cours (admin only)"""
        reservation = self.get_object()
        if reservation.statut != 'en_litige':
            return Response({'error': "Cette réservation n'est pas en litige."}, status=400)
            
        action_type = request.data.get('action') # 'rembourser_client' or 'payer_prestataire'
        notes = request.data.get('notes', '')
        
        if action_type not in ['rembourser_client', 'payer_prestataire']:
            return Response({'error': "Action de résolution invalide. Choisissez 'rembourser_client' ou 'payer_prestataire'."}, status=400)
            
        if action_type == 'payer_prestataire':
            reservation.statut = 'terminee'
            reservation.save()
            liberer_fonds_escrow(reservation)
            
            create_notification(
                reservation.service.prestataire.user,
                f"Le litige sur la réservation {reference('RES', reservation.pk)} a été résolu en votre faveur. Le solde de {reservation.paiement.montant_prestataire} FCFA a été crédité sur votre compte.",
                'paiement'
            )
            create_notification(
                reservation.client.user,
                f"Le litige sur la réservation {reference('RES', reservation.pk)} a été résolu en faveur du prestataire. Les fonds lui ont été transférés.",
                'systeme'
            )
        else: # rembourser_client
            paiement = reservation.paiement
            if paiement:
                paiement.statut = 'echoue'
                paiement.save(update_fields=['statut'])
                logger.info(f"Litige résa #{reservation.id} : remboursement client. Notes admin : {notes}")
                
            reservation.statut = 'annulee'
            reservation.save()
            
            create_notification(
                reservation.client.user,
                f"Le litige sur la réservation {reference('RES', reservation.pk)} a été résolu en votre faveur. Un remboursement de {reservation.montant} FCFA a été effectué sur votre Mobile Money.",
                'paiement'
            )
            create_notification(
                reservation.service.prestataire.user,
                f"Le litige sur la réservation {reference('RES', reservation.pk)} a été résolu en faveur du client. La réservation est annulée et les fonds ont été remboursés.",
                'systeme'
            )
            
        return Response(ReservationSerializer(reservation, context={'request': request}).data)


# ── Notification ─────────────────────────────────────────────────
class EvaluationViewSet(viewsets.ModelViewSet):
    serializer_class = EvaluationSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        """
        GET /evaluations/ → toutes les évaluations publiques (avec filtre optionnel ?service=<id>)
        Auth: comportement identique, mais on peut aussi filtrer les propres évaluations
        """
        qs = Evaluation.objects.all().order_by('-date_eval')

        # Filtre optionnel par service
        service_id = self.request.query_params.get('service')
        if service_id:
            qs = qs.filter(reservation__service_id=service_id)

        # Filtre optionnel par prestataire (page profil prestataire).
        prestataire_id = self.request.query_params.get('prestataire')
        if prestataire_id:
            qs = qs.filter(reservation__service__prestataire_id=prestataire_id)

        return qs

    def perform_create(self, serializer):
        raise PermissionError("Utilisez /reservations/{id}/evaluer/")

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        try:
            client = Client.objects.get(user=request.user)
            if instance.reservation.client != client:
                return Response({'error': 'Vous ne pouvez pas modifier cette évaluation'}, status=403)
        except Client.DoesNotExist:
            return Response({'error': 'Seul un client peut modifier une évaluation'}, status=403)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        try:
            client = Client.objects.get(user=request.user)
            if instance.reservation.client != client and not request.user.is_staff:
                return Response({'error': 'Vous ne pouvez pas supprimer cette évaluation'}, status=403)
        except Client.DoesNotExist:
            if not request.user.is_staff:
                return Response({'error': 'Seul un client peut supprimer une évaluation'}, status=403)
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def mes_evaluations(self, request):
        # Évaluations qui concernent l'utilisateur connecté (données ou reçues).
        user = request.user
        if hasattr(user, 'prestataire_profile'):
            evaluations = Evaluation.objects.filter(
                reservation__service__prestataire=user.prestataire_profile
            ).order_by('-date_eval')
        elif hasattr(user, 'client_profile'):
            evaluations = Evaluation.objects.filter(
                reservation__client=user.client_profile
            ).order_by('-date_eval')
        else:
            evaluations = Evaluation.objects.none()
        serializer = self.get_serializer(evaluations, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def service_evaluations(self, request):
        prestataire, created = Prestataire.objects.get_or_create(user=request.user)
        if created:
            logger.info(f"Created missing Prestataire profile for {request.user.username} in service_evaluations")
        evaluations = Evaluation.objects.filter(
            reservation__service__prestataire=prestataire
        ).prefetch_related('reservation__service').order_by('-date_eval')
        serializer = self.get_serializer(evaluations, many=True)
        return Response(serializer.data)


# ── Smart Matching IA ──────────────────────────────────────────────────
class SmartMatchViewSet(viewsets.ViewSet):
    permission_classes = [permissions.AllowAny]

    def haversine_distance(self, lat1, lon1, lat2, lon2):
        """Distance en km entre 2 points GPS"""
        R = 6371  # Rayon Terre km
        lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
        c = 2 * atan2(sqrt(a), sqrt(1-a))
        return R * c

    @action(detail=False, methods=['post'])
    def match(self, request):
        data = request.data
        try:
            client_lat = float(data.get('lat', 6.125))
            client_lon = float(data.get('lon', 1.232))
        except (TypeError, ValueError):
            return Response({'error': 'Position GPS invalide.'}, status=400)
        if not (-90 <= client_lat <= 90 and -180 <= client_lon <= 180):
            return Response({'error': 'Position GPS invalide.'}, status=400)
        budget_max = data.get('budget_max', 20000)
        categories = data.get('categories', [])
        if not isinstance(categories, (list, tuple)):
            categories = [categories]

        # Rayon choisi librement par le client (1 à 200 km)
        distance_max = data.get('distance_max', 20.0)
        try:
            distance_max = min(max(float(distance_max), 1.0), 200.0)
        except (TypeError, ValueError):
            distance_max = 20.0

        mieux_note = bool(data.get('mieux_note', False))

        # Convert coordinates to radians
        rad_lat_client = radians(client_lat)
        rad_lon_client = radians(client_lon)

        # Haversine expression directly in the database
        dlat = Radians(Cast(F('latitude'), FloatField())) - rad_lat_client
        dlon = Radians(Cast(F('longitude'), FloatField())) - rad_lon_client

        a = (
            Sin(dlat / 2.0) ** 2 +
            cos(rad_lat_client) * Cos(Radians(Cast(F('latitude'), FloatField()))) * Sin(dlon / 2.0) ** 2
        )

        distance_expr = ExpressionWrapper(
            2.0 * 6371.0 * ASin(Sqrt(a)),
            output_field=FloatField()
        )

        # Annotate active ateliers with their calculated distance in DB
        ateliers = Atelier.objects.filter(est_actif=True).annotate(
            distance_km=distance_expr
        ).select_related('prestataire__user', 'prestataire')
        
        services = Service.objects.filter(disponibilite=True).select_related('prestataire', 'categorie')

        # Categories normalization
        # Les catégories peuvent arriver sous forme d'identifiants (nombres) ou de noms
        categories_norm = [
            str(c).strip().lower()
            for c in (categories or [])
            if c is not None and str(c).strip() and not str(c).strip().isdigit()
        ]

        def normalize_accents(text):
            if not text:
                return ""
            import unicodedata
            normalized = unicodedata.normalize('NFKD', str(text))
            return "".join([c for c in normalized if not unicodedata.combining(c)]).strip().lower()

        categories_norm_clean = [normalize_accents(c) for c in categories_norm]

        categories_ids_clean = set()
        for c in (categories or []):
            try:
                categories_ids_clean.add(int(c))
            except (TypeError, ValueError):
                pass

        debug = bool(data.get('debug', False) or data.get('debug_smartmatch', False))
        debug_used_filters = {
            'budget_max': budget_max,
            'categories_raw': categories,
            'categories_norm': categories_norm,
            'categories_ids': list(categories_ids_clean),
            'client_lat': client_lat,
            'client_lon': client_lon,
        }

        # Statistiques calculées une seule fois par prestataire (et non plus à chaque service)
        from django.db.models import Avg as _Avg, Count as _Count, Q as _Q
        note_globale = Evaluation.objects.aggregate(m=_Avg('note'))['m']
        note_globale = float(note_globale) if note_globale is not None else 3.5
        stats_cache = {}

        def stats_prestataire(prestataire_id):
            if prestataire_id not in stats_cache:
                st = Reservation.objects.filter(service__prestataire_id=prestataire_id).aggregate(
                    total=_Count('id'),
                    terminees=_Count('id', filter=_Q(statut='terminee')),
                    note=_Avg('evaluation__note'),
                )
                stats_cache[prestataire_id] = (
                    float(st['note']) if st['note'] is not None else note_globale,
                    (st['terminees'] / st['total']) if st['total'] else 1.0,
                )
            return stats_cache[prestataire_id]

        services_par_prestataire = {}
        for s in services:
            services_par_prestataire.setdefault(s.prestataire_id, []).append(s)

        def calculate_matches(d_max):
            matches_dict = {}
            # Filter ateliers in DB using the distance calculated in DB
            ateliers_filtered = ateliers.filter(distance_km__lte=d_max)

            for atelier in ateliers_filtered:
                prestataire = atelier.prestataire
                distance_km = float(atelier.distance_km)

                if distance_km <= 0:
                    distance_km = 0.01

                prest_services = services_par_prestataire.get(prestataire.id, [])

                if categories_ids_clean or categories_norm_clean:
                    prest_services = [
                        s for s in prest_services
                        if (s.categorie_id in categories_ids_clean)
                        or (normalize_accents(s.categorie.nom if s.categorie else '') in categories_norm_clean)
                    ]

                for service in prest_services:
                    note_avg, completion_rate = stats_prestataire(prestataire.id)

                    # Weighted score formula: Score = (Note moyenne × 0.4) + (Taux de complétion × 0.3) - (Distance en km × 0.3)
                    final_score = (note_avg * 0.4) + (completion_rate * 0.3) - (distance_km * 0.3)

                    # Option to favor rating even more if requested
                    if mieux_note:
                        final_score = (note_avg * 0.6) + (completion_rate * 0.2) - (distance_km * 0.2)

                    current = matches_dict.get(service.id)
                    if current is None or final_score > current['score']:
                        matches_dict[service.id] = {
                            'score': final_score,
                            'distance': distance_km,
                        }
            return matches_dict

        best_by_service = calculate_matches(distance_max)

        # Aucun prestataire dans le rayon demandé : on propose les plus proches
        # au-delà, en le signalant explicitement (hors_rayon) au lieu de le masquer.
        hors_rayon = False
        if not best_by_service:
            best_by_service = calculate_matches(10000.0)
            hors_rayon = bool(best_by_service)

        if not best_by_service:
            msg = 'Aucun prestataire trouvé à proximité'
            if categories_ids_clean or categories_norm_clean:
                cat_services_qs = Service.objects.filter(disponibilite=True).select_related('prestataire', 'categorie')
                cat_services_qs = [
                    s for s in cat_services_qs
                    if (s.categorie_id in categories_ids_clean)
                    or (normalize_accents(s.categorie.nom if s.categorie else '') in categories_norm_clean)
                ]
                if not cat_services_qs:
                    msg = "Aucun service disponible dans cette catégorie pour le moment. Essayez une autre catégorie ou 'Tous'."
                else:
                    prest_ids = {s.prestataire_id for s in cat_services_qs}
                    has_any_atelier = Atelier.objects.filter(prestataire_id__in=prest_ids).exists()
                    has_active_atelier = Atelier.objects.filter(prestataire_id__in=prest_ids, est_actif=True).exists()
                    if not has_any_atelier:
                        msg = ("Cette catégorie a des services, mais le(s) prestataire(s) concerné(s) n'ont "
                               "pas encore renseigné leur atelier (localisation GPS), donc ils ne peuvent pas "
                               "apparaître dans le smart match. Essayez une autre catégorie ou 'Tous'."
                               )
                    elif not has_active_atelier:
                        msg = ("Cette catégorie a des services, mais l'atelier du/des prestataire(s) n'est pas "
                               "actif actuellement. Essayez une autre catégorie ou 'Tous'."
                               )
                    else:
                        msg = "Aucun prestataire trouvé pour cette catégorie. Essayez une autre catégorie ou 'Tous'."
            return Response({'top_matches': [], 'message': msg})

        sorted_services_full = sorted(best_by_service.items(), key=lambda kv: kv[1]['score'], reverse=True)
        sorted_services = sorted_services_full[:3]


        service_ids = [sid for sid, _ in sorted_services]
        service_map = {
            s.id: s
            for s in Service.objects.filter(id__in=service_ids)
            .select_related('prestataire', 'prestataire__user', 'categorie')
        }

        top_matches = []
        for sid, info in sorted_services:
            service = service_map.get(sid)
            if not service:
                continue

            prest_data = PrestataireSerializer(service.prestataire, context={'request': request}).data
            top_matches.append({
                'service_id': service.id,
                'nom': service.nom,
                'prestataire': (
                    f"{service.prestataire.user.first_name} {service.prestataire.user.last_name}".strip()
                    or service.prestataire.user.username
                ),
                'prix': float(service.prix),
                'similarity': float(info['score']),
                'distance': float(info['distance']),
                'note_moyenne': float(prest_data.get('note_moyenne') or 0.0),
                'badges': prest_data.get('badges', []),
            })

        # Debug: aider à vérifier que categories/budget impactent bien
        if debug:
            top_services_debug = []
            for sid, info in sorted_services:
                svc = service_map.get(sid)
                if not svc:
                    continue
                top_services_debug.append({
                    'service_id': sid,
                    'service_nom': svc.nom,
                    'categorie': (svc.categorie.nom if svc.categorie else None),
                    'prix': float(svc.prix),
                    'similarity': float(info['score']),
                    'distance_km': float(info['distance']),
                })

            return Response({
                'top_matches': top_matches,
                'hors_rayon': hors_rayon,
                'distance_max': distance_max,
                'debug': {
                    'filters': debug_used_filters,
                    'top_services': top_services_debug,
                }
            })

        return Response({'top_matches': top_matches, 'hors_rayon': hors_rayon, 'distance_max': distance_max})

    @action(detail=False, methods=['post'])
    def nlp_match(self, request):
        """
        Recherche en langage naturel : convertit une phrase utilisateur en critères
        de filtrage via LLM (Ollama, Groq, Mistral) avec un fallback local, puis
        exécute le smart matching de proximité.
        """
        query = request.data.get('query', '')
        client_lat = request.data.get('lat', 6.125)
        client_lon = request.data.get('lon', 1.232)

        if not query:
            return Response({'error': 'Requête vide'}, status=400)

        # 1. Collecter les catégories existantes en base
        existing_cats = list(Categorie.objects.all().values_list('nom', flat=True))
        
        system_prompt = (
            "Tu es un assistant IA spécialisé dans l'extraction de critères de recherche pour une plateforme de services au Togo. "
            "Tu devez impérativement extraire les critères d'une requête utilisateur sous forme d'un objet JSON valide unique. "
            "Ne réponds rien d'autre que l'objet JSON, sans aucun texte d'introduction ni balise markdown (pas de ```json ... ```), juste du JSON pur.\n\n"
            "Format attendu :\n"
            "{\n"
            "  \"categories\": [\"Nom Categorie\"],  # Liste de chaînes correspondant à l'une des catégories existantes si possible\n"
            "  \"budget_max\": 15000,                # Entier (en FCFA), ou null\n"
            "  \"distance_max\": 10.0,               # Décimal (en km), ou null\n"
            "  \"mieux_note\": false,                 # true si l'utilisateur veut le mieux noté, les meilleurs, etc.\n"
            "  \"disponibilite\": true               # true si l'utilisateur cherche quelqu'un de disponible ou de libre\n"
            "}\n\n"
            "Catégories existantes :\n"
            + ", ".join([f'"{c}"' for c in existing_cats]) + "\n\n"
            "Règles :\n"
            "- Si l'utilisateur dit 'pas cher' ou 'économique', fixe budget_max à 15000.\n"
            "- Si l'utilisateur dit 'proche' ou 'près', fixe distance_max à 5.0.\n"
            "- Fais correspondre la recherche à la catégorie existante la plus proche (ex: 'peintre' -> 'Peinture Domotique', 'plombier' -> 'Plomberie')."
        )

        bot_reply = None
        GROQ_API_KEY = config('GROQ_API_KEY', default='')
        MISTRAL_API_KEY = config('MISTRAL_API_KEY', default='')
        USE_OLLAMA = config('USE_OLLAMA', default=False, cast=bool)

        # A. Tentative avec Ollama (local)
        if USE_OLLAMA:
            ollama_base_url = config('OLLAMA_BASE_URL', default='http://localhost:11434')
            ollama_model = config('OLLAMA_MODEL', default='mistral')
            try:
                response = requests.post(
                    f"{ollama_base_url}/api/chat",
                    json={
                        "model": ollama_model,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": query}
                        ],
                        "stream": False,
                        "options": {"temperature": 0.0}
                    },
                    timeout=8
                )
                if response.status_code == 200:
                    bot_reply = response.json().get('message', {}).get('content', '')
            except Exception:
                pass

        # B. Tentative avec Groq (cloud)
        if not bot_reply and GROQ_API_KEY:
            url = "https://api.groq.com/openai/v1/chat/completions"
            headers = {
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": "llama-3.3-70b-versatile",
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": query}
                ],
                "temperature": 0.0,
                "response_format": {"type": "json_object"}
            }
            try:
                response = requests.post(url, headers=headers, json=payload, timeout=8)
                if response.status_code == 200:
                    bot_reply = response.json()['choices'][0]['message']['content']
            except Exception:
                pass

        # C. Tentative avec Mistral (cloud)
        if not bot_reply and MISTRAL_API_KEY:
            url = "https://api.mistral.ai/v1/chat/completions"
            headers = {
                "Authorization": f"Bearer {MISTRAL_API_KEY}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": config('MISTRAL_MODEL', default='open-mistral-7b'),
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": query}
                ],
                "temperature": 0.0,
                "response_format": {"type": "json_object"}
            }
            try:
                response = requests.post(url, headers=headers, json=payload, timeout=8)
                if response.status_code == 200:
                    bot_reply = response.json()['choices'][0]['message']['content']
            except Exception:
                pass

        # Parser JSON
        parsed_filters = None
        if bot_reply:
            try:
                cleaned_reply = bot_reply.strip()
                if cleaned_reply.startswith("```"):
                    lines = cleaned_reply.split("\n")
                    if lines[0].startswith("```"):
                        lines = lines[1:]
                    if lines[-1].startswith("```"):
                        lines = lines[:-1]
                    cleaned_reply = "\n".join(lines).strip()
                parsed_filters = json.loads(cleaned_reply)
            except Exception:
                pass

        # D. Fallback simulation locale si LLM indisponible ou erreur de parsing
        if not parsed_filters:
            parsed_filters = self._local_nlp_parse(query, existing_cats)

        # 2. Exécuter le matching à partir des filtres extraits
        categories = parsed_filters.get('categories') or []
        if not isinstance(categories, (list, tuple)):
            categories = [categories]
        # Catégorie choisie dans l'application : prioritaire sur l'interprétation du texte
        categories_client = request.data.get('categories') or []
        if isinstance(categories_client, (list, tuple)) and categories_client:
            categories = list(categories) + list(categories_client)
        budget_max = parsed_filters.get('budget_max')
        # Rayon réglé par le client (curseur) prioritaire sur celui déduit du texte
        distance_max = request.data.get('distance_max') or parsed_filters.get('distance_max') or 20.0
        mieux_note = bool(parsed_filters.get('mieux_note', False))
        disponibilite = parsed_filters.get('disponibilite')

        try:
            distance_max = min(max(float(distance_max), 1.0), 200.0)
        except (TypeError, ValueError):
            distance_max = 20.0
        try:
            client_lat, client_lon = float(client_lat), float(client_lon)
        except (TypeError, ValueError):
            return Response({'error': 'Position GPS invalide.'}, status=400)
        parsed_filters['distance_max'] = distance_max

        def normalize_accents(text):
            if not text:
                return ""
            import unicodedata
            normalized = unicodedata.normalize('NFKD', str(text))
            return "".join([c for c in normalized if not unicodedata.combining(c)]).strip().lower()

        categories_norm_clean = [
            normalize_accents(c) for c in categories
            if c is not None and str(c).strip() and not str(c).strip().isdigit()
        ]

        categories_ids_clean = set()
        for cat in Categorie.objects.all():
            cat_name_norm = normalize_accents(cat.nom)
            if cat_name_norm in categories_norm_clean or cat.nom in categories:
                categories_ids_clean.add(cat.id)
            for c in categories:
                try:
                    if int(c) == cat.id:
                        categories_ids_clean.add(cat.id)
                except (TypeError, ValueError):
                    pass

        ateliers = Atelier.objects.filter(est_actif=True).select_related('prestataire__user', 'prestataire')
        services = Service.objects.filter(disponibilite=True).select_related('prestataire', 'categorie')
        
        if disponibilite is True:
            ateliers = ateliers.filter(prestataire__statut_activite='disponible')

        services_par_prestataire = {}
        for s in services:
            services_par_prestataire.setdefault(s.prestataire_id, []).append(s)

        # Notes moyennes calculées en une requête (au lieu de 3 requêtes par service)
        from django.db.models import Avg as _Avg
        note_globale = Evaluation.objects.aggregate(m=_Avg('note'))['m']
        note_globale = float(note_globale) if note_globale is not None else 3.5
        notes_services = {
            row['service_id']: float(row['m'])
            for row in Reservation.objects.filter(evaluation__isnull=False)
            .values('service_id').annotate(m=_Avg('evaluation__note'))
            if row['m'] is not None
        }

        # Extract significant words from user query for text relevance scoring
        query_words = [w for w in normalize_accents(query).split() if len(w) >= 3 and w not in ["les", "des", "une", "pour", "dans", "avec", "chez", "sur", "par", "bon"]]

        def calculate_matches(d_max):
            matches_dict = {}
            for atelier in ateliers:
                prestataire = atelier.prestataire
                distance_km = float(
                    self.haversine_distance(
                        client_lat, client_lon,
                        float(atelier.latitude), float(atelier.longitude)
                    )
                )

                if distance_km <= 0:
                    distance_km = 0.01
                if distance_km > d_max:
                    continue

                distance_score = max(0.0, 1.0 - (distance_km / (d_max or 1.0)))
                prest_services = services_par_prestataire.get(prestataire.id, [])

                if categories_ids_clean or categories_norm_clean:
                    prest_services = [
                        s for s in prest_services
                        if (s.categorie_id in categories_ids_clean)
                        or (normalize_accents(s.categorie.nom if s.categorie else '') in categories_norm_clean)
                    ]

                for service in prest_services:
                    service_prix = float(service.prix or 0)
                    
                    if budget_max is not None:
                        try:
                            budget = float(budget_max)
                        except Exception:
                            budget = 20000.0
                        if service_prix > budget:
                            prix_norm = 0.05
                        else:
                            ratio = service_prix / (budget or 1.0)
                            prix_norm = 1.0 - (ratio * 0.8)
                    else:
                        prix_norm = 1.0

                    # Calculate text similarity score
                    text_score = 0.5  # Neutral default
                    if query_words:
                        service_text = normalize_accents(f"{service.nom} {service.description or ''} {service.categorie.nom if service.categorie else ''}")
                        match_count = 0
                        for word in query_words:
                            if word in service_text:
                                match_count += 1
                        text_score = match_count / len(query_words)

                    note_avg = notes_services.get(service.id, note_globale)

                    note_score = max(0.0, min(note_avg / 5.0, 1.0))
                    prix_score = prix_norm

                    # Incorporate text_score weight (35% relevance, 30% distance, 20% rating, 15% price)
                    distance_w = 0.30
                    note_w = 0.20
                    prix_w = 0.15
                    text_w = 0.35

                    if mieux_note:
                        note_w = 0.35
                        distance_w = 0.20
                        text_w = 0.30
                        prix_w = 0.15

                    weight_sum = (distance_w + note_w + prix_w + text_w) or 1.0
                    final_score = (
                        distance_w * distance_score +
                        note_w      * note_score +
                        prix_w      * prix_score +
                        text_w      * text_score
                    ) / weight_sum

                    current = matches_dict.get(service.id)
                    if current is None or final_score > current['score']:
                        matches_dict[service.id] = {
                            'score': final_score,
                            'distance': distance_km,
                        }
            return matches_dict

        best_by_service = calculate_matches(distance_max)

        hors_rayon = False
        if not best_by_service:
            best_by_service = calculate_matches(10000.0)
            hors_rayon = bool(best_by_service)

        top_matches = []
        if best_by_service:
            sorted_services_full = sorted(best_by_service.items(), key=lambda kv: kv[1]['score'], reverse=True)
            sorted_services = sorted_services_full[:5]
            
            service_ids = [sid for sid, _ in sorted_services]
            service_map = {
                s.id: s
                for s in Service.objects.filter(id__in=service_ids)
                .select_related('prestataire', 'prestataire__user', 'categorie')
            }

            for sid, info in sorted_services:
                service = service_map.get(sid)
                if not service:
                    continue

                prest_data = PrestataireSerializer(service.prestataire, context={'request': request}).data
                top_matches.append({
                    'service_id': service.id,
                    'nom': service.nom,
                    'prestataire': (
                        f"{service.prestataire.user.first_name} {service.prestataire.user.last_name}".strip()
                        or service.prestataire.user.username
                    ),
                    'prestataire_id': service.prestataire.id,
                    'categorie': service.categorie.nom if service.categorie else 'Aucune',
                    'prix': float(service.prix),
                    'similarity': float(info['score']),
                    'distance': float(info['distance']),
                    'note_moyenne': float(prest_data.get('note_moyenne') or 0.0),
                    'badges': prest_data.get('badges', []),
                })

        return Response({
            'query': query,
            'filters': parsed_filters,
            'top_matches': top_matches,
            'hors_rayon': hors_rayon,
            'distance_max': distance_max,
        })

    def _local_nlp_parse(self, query, existing_cats):
        def normalize_accents(text):
            if not text:
                return ""
            import unicodedata
            normalized = unicodedata.normalize('NFKD', str(text))
            return "".join([c for c in normalized if not unicodedata.combining(c)]).strip().lower()

        q_norm = normalize_accents(query)
        parsed = {
            "categories": [],
            "budget_max": None,
            "distance_max": None,
            "mieux_note": False,
            "disponibilite": None
        }

        # Dictionnaire des correspondances de mots-clés intelligents pour chaque catégorie du Togo
        keyword_map = {
            "Peinture": ["peint", "mur", "couleur", "renov", "badigeon"],
            "Électricité": ["elec", "courant", "prise", "ampoule", "cable", "disjoncteur", "lumiere", "panne d'electricite"],
            "Plomberie": ["plomb", "eau", "fuite", "tuyau", "robinet", "lavabo", "evier", "wc", "chasse", "evacuation", "canalisation"],
            "Maçonnerie": ["macon", "brique", "ciment", "beton", "dalle", "crepir", "fondation", "construction"],
            "Climatisation": ["clim", "froid", "airco", "ventilat"],
            "Climatisation & Froid": ["clim", "froid", "frigo", "congelateur", "refrigerateur"],
            "Menuiserie": ["menuis", "bois", "meuble", "table", "porte", "chaise", "placard", "charpente"],
            "Mécanique": ["mecanic", "auto", "moto", "panne", "moteur", "vehicule", "garage"],
            "Mécanique Auto": ["mecanic", "auto", "voiture", "moteur", "garage", "frein", "vidange", "amortisseur"],
            "Informatique": ["info", "ordinateur", "pc", "laptop", "software", "installation", "virus", "reseau", "ecran", "clavier"],
            "Coiffure": ["coif", "tresse", "cheveux", "coupe", "perruque", "tisser"],
            "Coiffure & Beauté": ["coif", "tresse", "maquillage", "ongle", "manucure", "pedicure", "esthetique", "soin du visage"],
            "Ménage": ["menag", "nettoy", "propr", "balai", "lessive", "vaisselle", "repassage"],
            "Nettoyage": ["nettoy", "propr", "lavage", "balayage", "poussiere", "vitre"],
            "Jardinage": ["jard", "fleur", "gazon", "arbre", "pelouse", "arros", "tondre", "plantes"],
            "Couture & Mode": ["coutur", "tailleur", "vetement", "habits", "robe", "chemise", "mesure", "pagne"],
            "Transport & Livraison": ["transp", "livr", "colis", "taxi", "chauffeur", "voyage", "course"],
            "Photographie": ["photo", "shoot", "camera", "video", "mariage", "image", "photographe"],
            "Cours & Formation": ["cours", "prof", "etud", "lecon", "soutien", "classe", "enseignant", "maths"],
            "Cuisine & Traiteur": ["cuis", "repas", "nourriture", "manger", "plat", "traiteur", "buffet", "fete"],
            "Santé & Bien-être": ["sant", "sante", "mass", "bien", "soin", "spa", "kine"],
            "Sécurité": ["secur", "gardien", "alarme", "surveill", "camera", "vigile"],
            "Déménagement": ["demenag", "carton", "camion", "deplacer"],
        }

        # 1. Correspondance par mots-clés du dictionnaire
        for cat_name, kw_list in keyword_map.items():
            for kw in kw_list:
                kw_norm = normalize_accents(kw)
                if kw_norm in q_norm:
                    if cat_name in existing_cats and cat_name not in parsed["categories"]:
                        parsed["categories"].append(cat_name)
                    break

        # 2. Correspondance directe si le nom de catégorie entier ou un de ses mots significatifs est dans la requête
        for cat_name in existing_cats:
            cat_norm = normalize_accents(cat_name)
            if cat_norm in q_norm and cat_name not in parsed["categories"]:
                parsed["categories"].append(cat_name)
            else:
                # Si des mots significatifs de la catégorie (ex: "plomberie", "electricite", "peinture") sont dans la requête
                words = [w for w in cat_norm.split() if len(w) >= 4 and w not in ["dans", "pour", "avec", "sans", "plus"]]
                for w in words:
                    if w in q_norm and cat_name not in parsed["categories"]:
                        parsed["categories"].append(cat_name)
                        break

        # 3. Budget
        if "pas cher" in q_norm or "economique" in q_norm or "abordable" in q_norm:
            parsed["budget_max"] = 15000
        elif "tres pas cher" in q_norm:
            parsed["budget_max"] = 5000

        import re
        budget_match = re.search(r'(\d{4,6})\s*(?:fcfa|f|cfa|francs)?', q_norm)
        if budget_match:
            parsed["budget_max"] = int(budget_match.group(1))

        # 4. Distance
        if "tres proche" in q_norm or "a cote" in q_norm or "tout pres" in q_norm:
            parsed["distance_max"] = 3.0
        elif "proche" in q_norm or "pres" in q_norm or "autour" in q_norm:
            parsed["distance_max"] = 6.0

        distance_match = re.search(r'(\d+(?:\.\d+)?)\s*km', q_norm)
        if distance_match:
            parsed["distance_max"] = float(distance_match.group(1))

        # 5. Mieux notés
        if "meilleur" in q_norm or "mieux note" in q_norm or "bien note" in q_norm or "top" in q_norm or "qualite" in q_norm:
            parsed["mieux_note"] = True

        # 6. Disponibilité
        if "dispo" in q_norm or "libre" in q_norm or "ce weekend" in q_norm or "aujourd'hui" in q_norm or "immediat" in q_norm or "urgent" in q_norm:
            parsed["disponibilite"] = True

        return parsed



# ── Admin ─────────────────────────────────────────────────────────
class SignalementViewSet(viewsets.ModelViewSet):
    serializer_class = SignalementSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        from ..models import Signalement, Client
        user = self.request.user
        if user.is_staff or user.type_compte == 'admin' or hasattr(user, 'admin_profile'):
            return Signalement.objects.select_related('client__user', 'prestataire__user').all()
        try:
            client = Client.objects.get(user=user)
            return Signalement.objects.select_related('client__user', 'prestataire__user').filter(client=client)
        except Client.DoesNotExist:
            return Signalement.objects.none()

    def perform_create(self, serializer):
        from ..models import Client, Signalement
        try:
            client = Client.objects.get(user=self.request.user)
        except Client.DoesNotExist:
            raise serializers.ValidationError({'error': "Seuls les clients peuvent signaler un prestataire."})
            
        signalement = serializer.save(client=client)
        
        # Notify all admins (is_staff = True)
        from django.contrib.auth import get_user_model
        User = get_user_model()
        admins = User.objects.filter(is_staff=True)
        prestataire_name = signalement.prestataire.user.get_full_name() or signalement.prestataire.user.username
        
        for admin in admins:
            try:
                create_notification(
                    admin,
                    f"SIGNALEMENT : Le prestataire {prestataire_name} a été signalé par {self.request.user.username} (Motif: {signalement.motif}).",
                    "compte"
                )
            except Exception as e:
                logger.error(f"Failed to notify admin {admin.username} for signalement: {e}")


class FavoriViewSet(viewsets.ModelViewSet):
    serializer_class = FavoriSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        from ..models import Favori, Client
        try:
            client = Client.objects.get(user=self.request.user)
            return Favori.objects.select_related('client__user', 'prestataire__user').filter(client=client)
        except Client.DoesNotExist:
            return Favori.objects.none()

    def perform_create(self, serializer):
        from ..models import Client
        try:
            client = Client.objects.get(user=self.request.user)
        except Client.DoesNotExist:
            raise serializers.ValidationError({'error': "Seuls les clients ont une liste de favoris."})
        serializer.save(client=client)

    @action(detail=False, methods=['post'])
    def toggle(self, request):
        from ..models import Client, Prestataire, Favori
        try:
            client = Client.objects.get(user=request.user)
        except Client.DoesNotExist:
            return Response({'error': "Seuls les clients ont des favoris."}, status=403)
            
        prestataire_id = request.data.get('prestataire')
        if not prestataire_id:
            return Response({'error': "ID du prestataire manquant."}, status=400)
            
        try:
            prestataire = Prestataire.objects.get(id=prestataire_id)
        except Prestataire.DoesNotExist:
            return Response({'error': "Prestataire non trouvé."}, status=404)
            
        favori_qs = Favori.objects.filter(client=client, prestataire=prestataire)
        if favori_qs.exists():
            favori_qs.delete()
            return Response({'status': 'removed', 'message': 'Prestataire retiré des favoris.'})
        else:
            Favori.objects.create(client=client, prestataire=prestataire)
            return Response({'status': 'added', 'message': 'Prestataire ajouté aux favoris.'})

