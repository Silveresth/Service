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

class DemandeRetraitViewSet(viewsets.ModelViewSet):
    serializer_class = DemandeRetraitSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff:
            return DemandeRetrait.objects.all()
        try:
            prestataire = Prestataire.objects.get(user=user)
            return DemandeRetrait.objects.filter(prestataire=prestataire)
        except Prestataire.DoesNotExist:
            return DemandeRetrait.objects.none()

    def perform_create(self, serializer):
        from django.db import transaction
        try:
            with transaction.atomic():
                prestataire = Prestataire.objects.select_for_update().get(user=self.request.user)
                montant = serializer.validated_data['montant']
                
                if prestataire.solde < montant:
                    from rest_framework.exceptions import ValidationError
                    raise ValidationError("Solde insuffisant pour ce retrait.")
                
                # Déduire du solde immédiatement (sécurité)
                prestataire.solde = F('solde') - montant
                prestataire.save()
                
                serializer.save(prestataire=prestataire)
            
            # Notifier l'admin dans les logs
            logger.info(f"Nouvelle demande de retrait de {montant} par {self.request.user.username}")
            
            # Créer des notifications système pour tous les administrateurs
            try:
                from django.contrib.auth import get_user_model
                from ..utils_notifications import create_notification
                
                User = get_user_model()
                admins = User.objects.filter(is_staff=True)
                for admin in admins:
                    create_notification(
                        admin,
                        f"Nouvelle demande de retrait de {montant} FCFA par le prestataire {self.request.user.get_full_name() or self.request.user.username}.",
                        'systeme'
                    )
            except Exception as e:
                logger.error(f"Erreur lors de la notification des administrateurs pour le retrait : {e}")
                
        except Prestataire.DoesNotExist:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Seuls les prestataires peuvent demander un retrait.")

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAdminUser])
    def valider(self, request, pk=None):
        from django.db import transaction
        retrait = self.get_object()
        if retrait.statut != 'en_attente':
            return Response({'error': 'Cette demande a déjà été traitée.'}, status=400)
            
        try:
            with transaction.atomic():
                retrait = DemandeRetrait.objects.select_for_update().get(pk=retrait.pk)
                if retrait.statut != 'en_attente':
                    return Response({'error': 'Cette demande a déjà été traitée.'}, status=400)
                    
                retrait.statut = 'validee'
                retrait.date_validation = timezone.now()
                retrait.notes_admin = request.data.get('notes_admin', '')
                retrait.save()
                
                transaction.on_commit(lambda: create_notification(
                    retrait.prestataire.user,
                    f"Votre demande de retrait de {retrait.montant} FCFA a été validée. L'argent a été envoyé sur votre numéro {retrait.numero_paiement}.",
                    'systeme'
                ))
        except Exception as e:
            logger.error(f"[valider] Erreur validation : {str(e)}", exc_info=True)
            return Response({'error': 'Erreur interne lors du traitement.'}, status=500)
            
        return Response(DemandeRetraitSerializer(retrait).data)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAdminUser])
    def rejeter(self, request, pk=None):
        from django.db import transaction
        retrait = self.get_object()
        if retrait.statut != 'en_attente':
            return Response({'error': 'Cette demande a déjà été traitée.'}, status=400)
        
        try:
            with transaction.atomic():
                retrait = DemandeRetrait.objects.select_for_update().get(pk=retrait.pk)
                if retrait.statut != 'en_attente':
                    return Response({'error': 'Cette demande a déjà été traitée.'}, status=400)

                retrait.statut = 'rejetee'
                retrait.notes_admin = request.data.get('notes_admin', "Refusé par l'admin.")
                retrait.save()
                
                # Rendre l'argent au prestataire sous lock
                prestataire = Prestataire.objects.select_for_update().get(id=retrait.prestataire_id)
                prestataire.solde = F('solde') + retrait.montant
                prestataire.save()
                
                # Notification
                transaction.on_commit(lambda: create_notification(
                    retrait.prestataire.user,
                    f"Votre demande de retrait de {retrait.montant} FCFA a été rejetée. Motif : {retrait.notes_admin}",
                    'systeme'
                ))
        except Exception as e:
            logger.error(f"[rejeter] Erreur rejet : {str(e)}", exc_info=True)
            return Response({'error': 'Erreur interne lors du traitement.'}, status=500)
            
        return Response(DemandeRetraitSerializer(retrait).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def initier_paiement(request):
    from django.db import transaction
    
    service_id      = request.data.get('service_id')
    reservation_id  = request.data.get('reservation_id')
    phone_number    = request.data.get('phone_number')
    network         = request.data.get('network')
    identifier      = f"SM{uuid.uuid4().hex[:12].upper()}"

    if not reservation_id:
        return Response({"error": "ID de réservation requis"}, status=400)

    try:
        client = Client.objects.get(user=request.user)
    except Client.DoesNotExist:
        return Response({"error": "Vous devez être un client pour payer"}, status=403)

    try:
        with transaction.atomic():
            reservation = Reservation.objects.select_for_update().select_related('service', 'client__user').get(id=reservation_id, client=client)
            
            if reservation.statut != 'en_attente_paiement':
                return Response({"error": "Cette réservation n'est pas en attente de paiement"}, status=400)

            # Prevent double-payment initiation for the specific stage
            if Paiement.objects.filter(reservation=reservation, statut__in=['pending', 'confirme']).exclude(montant_prestataire=0).exists():
                return Response({"error": "Le paiement final est déjà en cours ou complété."}, status=400)
            
            service_obj = reservation.service
            prix   = float(reservation.montant)
            
            # Dynamic commission based on provider subscription (Standard/Gratuit: 10%, Pro: 3%, Prestige: 0%)
            prestataire = service_obj.prestataire
            prestataire = expirer_abonnement_si_necessaire(prestataire)
            plan = prestataire.type_abonnement

            commission_rate = 0.10  # standard/gratuit
            if plan == 'pro':
                commission_rate = 0.03
            elif plan == 'prestige':
                commission_rate = 0.00
                
            frais  = round(prix * commission_rate, 2)
            montant_prestataire = round(prix - frais, 2)
            total  = int(prix)
            description = f"Paiement final reservation #{reservation.id}"
            
            # Update reservation amount to total (just in case)
            reservation.montant = total
            reservation.save()

            # ── MODE SIMULATION (DEBUG ou SIMULATE_PAYMENTS) ──────────
            if settings.DEBUG or getattr(settings, 'SIMULATE_PAYMENTS', False):
                paiement = Paiement.objects.create(
                    reservation=reservation,
                    methode=network.lower() if network else 'flooz',
                    montant_total=total,
                    montant_prestataire=montant_prestataire,
                    montant_frais=frais,
                    telephone=phone_number or '',
                    transaction_ref=identifier,
                    tx_reference_paygate=f'SIM-{identifier}',
                    statut='confirme'
                )
                reservation.paiement = paiement
                
                reservation.statut = 'confirmee'
                reservation.save()

                # Notifications
                transaction.on_commit(lambda: create_notification(
                    reservation.client.user,
                    f"Votre paiement pour '{reservation.service.nom}' a été confirmé. Le chat avec le prestataire est maintenant ouvert.",
                    'paiement'
                ))
                transaction.on_commit(lambda: create_notification(
                    reservation.service.prestataire.user,
                    f"Le client {client.user.username} a payé pour '{reservation.service.nom}'. Le chat est ouvert.",
                    'paiement'
                ))

                return Response({
                    "tx_reference": f'SIM-{identifier}',
                    "identifier":   identifier,
                    "reservation_id": reservation.id,
                    "simulation":   True,
                    "message":      "Paiement final simulé avec succès — réservation confirmée",
                })
            # ────────────────────────────────────────────────────────
    except Reservation.DoesNotExist:
        return Response({"error": "Réservation introuvable"}, status=404)

    # --- PRODUCTION MODE ---
    # Call PayGate API
    try:
        pg_response = requests.post(
            "https://paygateglobal.com/api/v1/pay",
            json={
                "auth_token":   settings.PAYGATE_TOKEN,
                "phone_number": phone_number,
                "amount":       total,
                "network":      network.upper() if network else "TMONEY",
                "identifier":   identifier,
                "description":  description,
            },
            timeout=15
        )
        logger.info(f"PayGate response status: {pg_response.status_code}, content: {pg_response.text}")
        pg_data = pg_response.json()
    except Exception as e:
        logger.error(f"Erreur reseau/JSON Paygate: {str(e)}")
        return Response({"error": f"Erreur réseau/JSON PayGate : {str(e)}"}, status=502)

    status_code = pg_data.get('status')
    if status_code not in [0, '0']:
        error_msgs = {
            2: "Jeton d'authentification invalide (auth_token incorrect)",
            4: "Paramètres invalides transmis à Paygate (vérifiez le numéro et le réseau)",
            6: "Doublon détecté (cette transaction existe déjà)",
            '2': "Jeton d'authentification invalide (auth_token incorrect)",
            '4': "Paramètres invalides transmis à Paygate (vérifiez le numéro et le réseau)",
            '6': "Doublon détecté (cette transaction existe déjà)",
        }
        msg = error_msgs.get(status_code, pg_data.get('message'))
        if not msg:
            msg = f"Réponse PayGate inattendue : {pg_response.text}"
        return Response({"error": msg}, status=400)

    # Save the pending payment in a transaction
    try:
        with transaction.atomic():
            reservation = Reservation.objects.select_for_update().get(id=reservation_id)
            if Paiement.objects.filter(reservation=reservation, statut__in=['pending', 'confirme']).exclude(montant_prestataire=0).exists():
                return Response({"error": "Le paiement final est déjà en cours ou complété."}, status=400)

            paiement = Paiement.objects.create(
                reservation=reservation,
                methode=network.lower() if network else 'tmoney',
                montant_total=total,
                montant_prestataire=montant_prestataire,
                montant_frais=frais,
                telephone=phone_number,
                transaction_ref=identifier,
                tx_reference_paygate=pg_data.get('tx_reference', ''),
                statut='pending'
            )
            reservation.paiement = paiement
            reservation.save()
    except Exception as e:
        logger.error(f"Erreur lors de la création du paiement pending: {str(e)}", exc_info=True)
        return Response({"error": "Erreur interne lors de l'enregistrement du paiement."}, status=500)

    return Response({
        "tx_reference": pg_data.get('tx_reference'),
        "identifier":   identifier,
        "reservation_id": reservation.id,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def initier_paiement_abonnement(request):
    """Permet à un prestataire de payer son abonnement Pro/Prestige directement
    par Mobile Money (Flooz / Mix by Yas), sans passer par son solde interne.
    Utile notamment quand le solde du prestataire est à 0 FCFA."""
    from django.db import transaction
    from django.utils import timezone

    plan          = request.data.get('plan')
    phone_number  = request.data.get('phone_number')
    network       = request.data.get('network')
    identifier    = f"SUB{uuid.uuid4().hex[:12].upper()}"

    if plan not in ['pro', 'prestige']:
        return Response({"error": "Plan invalide. Choisissez 'pro' ou 'prestige'."}, status=400)

    if not phone_number:
        return Response({"error": "Numéro de téléphone requis."}, status=400)

    try:
        prestataire = Prestataire.objects.get(user=request.user)
    except Prestataire.DoesNotExist:
        return Response({"error": "Vous devez être prestataire pour souscrire à un abonnement."}, status=403)

    prestataire = expirer_abonnement_si_necessaire(prestataire)

    costs = {'pro': 5000, 'prestige': 15000}
    cost = costs[plan]

    # Réactivation gratuite : CE plan précis a déjà été payé et sa période
    # de 30 jours n'est pas encore écoulée -> pas besoin de repasser par
    # Paygate. N'affecte pas les autres plans éventuellement déjà payés.
    souscription_valide = get_souscription_valide(prestataire, plan)
    if souscription_valide:
        prestataire.type_abonnement = plan
        prestataire.date_expiration_abonnement = souscription_valide.date_expiration
        prestataire.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])

        try:
            create_notification(
                request.user,
                f"Abonnement {plan.upper()} réactivé sans frais (déjà payé jusqu'au "
                f"{prestataire.date_expiration_abonnement.strftime('%d/%m/%Y')}).",
                "compte"
            )
        except Exception:
            pass

        return Response({
            "already_paid": True,
            "message": f"Abonnement {plan.upper()} réactivé sans frais.",
            "type_abonnement": prestataire.type_abonnement,
            "date_expiration_abonnement": prestataire.date_expiration_abonnement,
        })

    # Empêche de lancer deux paiements d'abonnement en parallèle
    if Paiement.objects.filter(prestataire=prestataire, type_abonnement_vise=plan, statut='pending').exists():
        return Response({"error": "Un paiement pour cet abonnement est déjà en cours."}, status=400)

    # ── MODE SIMULATION (DEBUG ou SIMULATE_PAYMENTS) ──────────
    if settings.DEBUG or getattr(settings, 'SIMULATE_PAYMENTS', False):
        with transaction.atomic():
            prestataire = Prestataire.objects.select_for_update().get(id=prestataire.id)
            expiration = timezone.now() + timezone.timedelta(days=30)

            Paiement.objects.create(
                prestataire=prestataire,
                type_abonnement_vise=plan,
                montant_total=cost,
                montant_prestataire=0,
                montant_frais=cost,
                telephone=phone_number,
                methode=network.lower() if network else 'flooz',
                transaction_ref=identifier,
                tx_reference_paygate=f'SIM-{identifier}',
                statut='confirme',
            )

            enregistrer_paiement_abonnement(prestataire, plan, expiration)

        try:
            create_notification(
                request.user,
                f"Félicitations ! Votre abonnement {plan.upper()} a été activé pour 30 jours via Mobile Money ({cost:,} FCFA).",
                "compte"
            )
        except Exception:
            pass

        return Response({
            "tx_reference": f'SIM-{identifier}',
            "identifier": identifier,
            "simulation": True,
            "message": "Paiement simulé avec succès — abonnement activé",
            "type_abonnement": prestataire.type_abonnement,
            "date_expiration_abonnement": prestataire.date_expiration_abonnement,
        })
    # ────────────────────────────────────────────────────────

    # --- PRODUCTION MODE : appel PayGate ---
    try:
        pg_response = requests.post(
            "https://paygateglobal.com/api/v1/pay",
            json={
                "auth_token":   settings.PAYGATE_TOKEN,
                "phone_number": phone_number,
                "amount":       cost,
                "network":      network.upper() if network else "TMONEY",
                "identifier":   identifier,
                "description":  f"Abonnement {plan.upper()}",
            },
            timeout=15
        )
        logger.info(f"PayGate response (abonnement) status: {pg_response.status_code}, content: {pg_response.text}")
        pg_data = pg_response.json()
    except Exception as e:
        logger.error(f"Erreur reseau/JSON Paygate (abonnement): {str(e)}")
        return Response({"error": f"Erreur réseau/JSON PayGate : {str(e)}"}, status=502)

    status_code = pg_data.get('status')
    if status_code not in [0, '0']:
        error_msgs = {
            2: "Jeton d'authentification invalide (auth_token incorrect)",
            4: "Paramètres invalides transmis à Paygate (vérifiez le numéro et le réseau)",
            6: "Doublon détecté (cette transaction existe déjà)",
            '2': "Jeton d'authentification invalide (auth_token incorrect)",
            '4': "Paramètres invalides transmis à Paygate (vérifiez le numéro et le réseau)",
            '6': "Doublon détecté (cette transaction existe déjà)",
        }
        msg = error_msgs.get(status_code, pg_data.get('message'))
        if not msg:
            msg = f"Réponse PayGate inattendue : {pg_response.text}"
        return Response({"error": msg}, status=400)

    try:
        with transaction.atomic():
            Paiement.objects.create(
                prestataire=prestataire,
                type_abonnement_vise=plan,
                montant_total=cost,
                montant_prestataire=0,
                montant_frais=cost,
                telephone=phone_number,
                methode=network.lower() if network else 'tmoney',
                transaction_ref=identifier,
                tx_reference_paygate=pg_data.get('tx_reference', ''),
                statut='pending',
            )
    except Exception as e:
        logger.error(f"Erreur lors de la création du paiement d'abonnement pending: {str(e)}", exc_info=True)
        return Response({"error": "Erreur interne lors de l'enregistrement du paiement."}, status=500)

    return Response({
        "tx_reference": pg_data.get('tx_reference'),
        "identifier": identifier,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def initier_recharge_solde(request):
    """Permet à un prestataire de recharger son solde virtuel par Mobile Money (Flooz / Mix by Yas)."""
    from django.db import transaction
    from django.db.models import F
    
    montant = request.data.get('montant')
    phone_number = request.data.get('phone_number')
    network = request.data.get('network')
    identifier = f"RCG{uuid.uuid4().hex[:12].upper()}"

    if not montant:
        return Response({"error": "Montant requis."}, status=400)
    try:
        montant = int(montant)
        if montant <= 0:
            return Response({"error": "Le montant doit être supérieur à 0."}, status=400)
    except ValueError:
        return Response({"error": "Montant invalide."}, status=400)

    if not phone_number:
        return Response({"error": "Numéro de téléphone requis."}, status=400)

    try:
        prestataire = Prestataire.objects.get(user=request.user)
    except Prestataire.DoesNotExist:
        return Response({"error": "Vous devez être prestataire pour recharger votre solde."}, status=403)

    # ── MODE SIMULATION (DEBUG ou SIMULATE_PAYMENTS) ──────────
    if settings.DEBUG or getattr(settings, 'SIMULATE_PAYMENTS', False):
        with transaction.atomic():
            prestataire = Prestataire.objects.select_for_update().get(id=prestataire.id)
            Paiement.objects.create(
                prestataire=prestataire,
                type_abonnement_vise='recharge',
                montant_total=montant,
                montant_prestataire=montant,
                montant_frais=0,
                telephone=phone_number,
                methode=network.lower() if network else 'flooz',
                transaction_ref=identifier,
                tx_reference_paygate=f'SIM-{identifier}',
                statut='confirme',
            )
            prestataire.solde = F('solde') + montant
            prestataire.save()

        try:
            create_notification(
                request.user,
                f"Votre solde a été rechargé de {montant:,} FCFA via Mobile Money.",
                "compte"
            )
        except Exception:
            pass

        # Reload profile to get actual updated numeric balance
        prestataire.refresh_from_db()
        return Response({
            "tx_reference": f'SIM-{identifier}',
            "identifier": identifier,
            "simulation": True,
            "message": "Recharge simulée avec succès",
            "solde": float(prestataire.solde),
        })
    # ────────────────────────────────────────────────────────

    # --- PRODUCTION MODE : appel PayGate ---
    try:
        pg_response = requests.post(
            "https://paygateglobal.com/api/v1/pay",
            json={
                "auth_token":   settings.PAYGATE_TOKEN,
                "phone_number": phone_number,
                "amount":       montant,
                "network":      network.upper() if network else "TMONEY",
                "identifier":   identifier,
                "description":  f"Recharge de solde prestataire",
            },
            timeout=15
        )
        logger.info(f"PayGate response (recharge) status: {pg_response.status_code}, content: {pg_response.text}")
        pg_data = pg_response.json()
    except Exception as e:
        logger.error(f"Erreur reseau/JSON Paygate (recharge): {str(e)}")
        return Response({"error": f"Erreur réseau/JSON PayGate : {str(e)}"}, status=502)

    status_code = pg_data.get('status')
    if status_code not in [0, '0']:
        error_msgs = {
            2: "Jeton d'authentification invalide (auth_token incorrect)",
            4: "Paramètres invalides transmis à Paygate (vérifiez le numéro et le réseau)",
            6: "Doublon détecté (cette transaction existe déjà)",
            '2': "Jeton d'authentification invalide (auth_token incorrect)",
            '4': "Paramètres invalides transmis à Paygate (vérifiez le numéro et le réseau)",
            '6': "Doublon détecté (cette transaction existe déjà)",
        }
        msg = error_msgs.get(status_code, pg_data.get('message'))
        if not msg:
            msg = f"Réponse PayGate inattendue : {pg_response.text}"
        return Response({"error": msg}, status=400)

    try:
        with transaction.atomic():
            Paiement.objects.create(
                prestataire=prestataire,
                type_abonnement_vise='recharge',
                montant_total=montant,
                montant_prestataire=montant,
                montant_frais=0,
                telephone=phone_number,
                methode=network.lower() if network else 'tmoney',
                transaction_ref=identifier,
                tx_reference_paygate=pg_data.get('tx_reference', ''),
                statut='pending',
            )
    except Exception as e:
        logger.error(f"Erreur lors de la création du paiement de recharge pending: {str(e)}", exc_info=True)
        return Response({"error": "Erreur interne lors de l'enregistrement du paiement."}, status=500)

    return Response({
        "tx_reference": pg_data.get('tx_reference'),
        "identifier": identifier,
    })


@csrf_exempt
def paygate_callback(request):
    from django.db import transaction

    if request.method != 'POST':
        return JsonResponse({"error": "Method not allowed"}, status=405)

    # Vérification de l'authenticité de l'appel : sans ça, n'importe qui
    # connaissant (ou devinant) un "identifier" peut forger une confirmation
    # de paiement en POSTant directement sur cet endpoint.
    # Le secret doit être configuré côté PayGate dans l'URL de callback :
    # https://.../api/paiement/callback/?secret=XXXX
    expected_secret = settings.PAYGATE_CALLBACK_SECRET
    if expected_secret:
        provided_secret = request.GET.get('secret') or request.headers.get('X-Paygate-Secret')
        if provided_secret != expected_secret:
            logger.warning("paygate_callback: secret invalide ou manquant, requête rejetée.")
            return JsonResponse({"error": "Non autorisé"}, status=403)
    else:
        logger.warning(
            "paygate_callback: PAYGATE_CALLBACK_SECRET n'est pas configuré, "
            "le webhook accepte des requêtes non vérifiées. À corriger en production."
        )

    try:
        data = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({"error": "JSON invalide"}, status=400)

    identifier = data.get('identifier')
    statut_pg  = data.get('status')

    if not identifier:
        return JsonResponse({"error": "Identifier manquant"}, status=400)

    try:
        with transaction.atomic():
            # Lock the payment row using select_for_update
            paiement = Paiement.objects.select_for_update().select_related(
                'reservation__client__user', 
                'reservation__service__prestataire__user',
                'prestataire__user',
                'client__user'
            ).get(transaction_ref=identifier)

            # La réservation liée n'était jamais récupérée avant (bug) :
            # le code utilisait une variable `reservation` non définie,
            # ce qui provoquait un NameError et annulait toute la transaction
            # (le paiement n'était donc jamais réellement confirmé).
            reservation = paiement.reservation

            # Idempotency check: if already confirmed, do not credit again
            if paiement.statut == 'confirme':
                return JsonResponse({"ok": True, "message": "Paiement déjà confirmé."})

            # Paygate n'envoie cette notification que lorsque le paiement est réussi,
            # ou renvoie statut 0. Donc s'il est None ou égal à 0/'success', on valide.
            paiement_reussi = statut_pg is None or statut_pg in [0, '0', 'success', 'SUCCESS']

            # ── Cas 1 : paiement d'un abonnement ou recharge de solde (pas de réservation liée) ──
            if reservation is None:
                if paiement_reussi:
                    paiement.statut = 'confirme'
                    paiement.save()

                    if paiement.prestataire_id:
                        prestataire = paiement.prestataire
                        if paiement.type_abonnement_vise == 'recharge':
                            from django.db.models import F
                            prestataire.solde = F('solde') + paiement.montant_total
                            prestataire.save()
                            transaction.on_commit(lambda: create_notification(
                                prestataire.user,
                                f"Votre compte a été rechargé de {float(paiement.montant_total):,} FCFA avec succès via Mobile Money.",
                                'compte'
                            ))
                        else:
                            from django.utils import timezone
                            plan = paiement.type_abonnement_vise
                            expiration = timezone.now() + timezone.timedelta(days=30)
                            enregistrer_paiement_abonnement(prestataire, plan, expiration)

                            transaction.on_commit(lambda: create_notification(
                                prestataire.user,
                                f"Félicitations ! Votre abonnement {plan.upper()} a été activé avec succès pour 30 jours via Mobile Money.",
                                'compte'
                            ))
                    elif paiement.client_id:
                        client = paiement.client
                        from django.utils import timezone
                        plan = paiement.type_abonnement_vise
                        expiration = timezone.now() + timezone.timedelta(days=30)
                        client.type_abonnement = plan
                        client.date_expiration_abonnement = expiration
                        client.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])

                        transaction.on_commit(lambda: create_notification(
                            client.user,
                            f"Félicitations ! Votre abonnement {plan.upper()} a été activé avec succès pour 30 jours via Mobile Money.",
                            'compte'
                        ))
                else:
                    paiement.statut = 'echoue'
                    paiement.save()

                return JsonResponse({"ok": True})

            # ── Cas 2 : paiement d'une réservation (comportement existant) ──
            if paiement_reussi:
                paiement.statut = 'confirme'
                paiement.save()

                reservation.statut = 'confirmee'
                reservation.save()

                # Système Séquestre : L'argent est conservé en séquestre et n'est pas crédité immédiatement
                # Il sera libéré lorsque le client confirmera que le travail est terminé.

                # Send notifications on commit
                transaction.on_commit(lambda: create_notification(
                    reservation.client.user,
                    f"Votre paiement pour '{reservation.service.nom}' a été confirmé. Le chat avec le prestataire est maintenant ouvert.",
                    'paiement'
                ))
                transaction.on_commit(lambda: create_notification(
                    reservation.service.prestataire.user,
                    f"Le client {reservation.client.user.username} a payé pour '{reservation.service.nom}'. Le chat est ouvert.",
                    'paiement'
                ))
            else:
                paiement.statut = 'echoue'
                paiement.save()
                
    except Paiement.DoesNotExist:
        return JsonResponse({"error": "Paiement inconnu"}, status=404)
    except Exception as e:
        logger.error(f"Erreur dans paygate_callback: {str(e)}", exc_info=True)
        return JsonResponse({"error": "Erreur interne de traitement"}, status=500)

    return JsonResponse({"ok": True})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def verifier_paiement(request):
    identifier = request.query_params.get('identifier')
    if not identifier:
        return Response({"error": "Paramètre 'identifier' manquant"}, status=400)

    try:
        paiement = Paiement.objects.get(transaction_ref=identifier)
        return Response({"statut": paiement.statut})
    except Paiement.DoesNotExist:
        return Response({"error": "Paiement introuvable"}, status=404)


class PaiementViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PaiementSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.is_superuser or getattr(user, 'type_compte', None) == 'admin':
            return Paiement.objects.all().order_by('-date_paiement')

        if user.type_compte == 'prestataire':
            try:
                prestataire = Prestataire.objects.get(user=user)
                return Paiement.objects.filter(
                    Q(prestataire=prestataire) | Q(reservation__service__prestataire=prestataire)
                ).distinct().order_by('-date_paiement')
            except Prestataire.DoesNotExist:
                return Paiement.objects.none()

        # Client
        try:
            client = Client.objects.get(user=user)
            return Paiement.objects.filter(
                Q(client=client) | Q(reservation__client=client)
            ).distinct().order_by('-date_paiement')
        except Client.DoesNotExist:
            return Paiement.objects.none()
