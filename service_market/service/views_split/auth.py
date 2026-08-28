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
from google.oauth2 import id_token as google_id_token
from google.auth.transport import requests as google_requests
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

class AuthViewSet(viewsets.ViewSet):
    permission_classes = [permissions.AllowAny]
    # Limite le débit sur login/register/google pour réduire le brute-force
    # de mots de passe (voir DEFAULT_THROTTLE_RATES dans settings.py).
    throttle_classes = [LoginRateThrottle]

    @action(detail=False, methods=['post'])
    def login(self, request):
        login_input = request.data.get('username')
        password = request.data.get('password')
        
        username = login_input
        if login_input:
            from django.db.models import Q
            try:
                compte = Compte.objects.filter(Q(username__iexact=login_input) | Q(telephone=login_input)).first()
                if compte:
                    username = compte.username
            except Exception:
                pass

        user = authenticate(
            username=username,
            password=password
        )
        if user:
            refresh = RefreshToken.for_user(user)
            return Response({
                'access':  str(refresh.access_token),
                'refresh': str(refresh),
                'user':    CompteSerializer(user).data
            })
        return Response({'error': 'Identifiants invalides'}, status=400)

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def me(self, request):
        return Response(CompteSerializer(request.user).data)

    @action(detail=False, methods=['post'])
    def register_client(self, request):
        serializer = RegisterClientSerializer(data=request.data)
        if serializer.is_valid():
            compte = serializer.save()
            return Response(CompteSerializer(compte).data, status=201)
        return Response(serializer.errors, status=400)

    @action(detail=False, methods=['post'])
    def register_prestataire(self, request):
        serializer = RegisterPrestataireSerializer(data=request.data)
        if serializer.is_valid():
            compte = serializer.save()
            return Response(CompteSerializer(compte).data, status=201)
        return Response(serializer.errors, status=400)

    @action(detail=False, methods=['post'])
    def register(self, request):
        type_compte = request.data.get('type_compte', 'client')
        if type_compte == 'prestataire':
            return self.register_prestataire(request)
        return self.register_client(request)

    @action(detail=False, methods=['post'])
    def validate_field(self, request):
        field = request.data.get('field')
        value = request.data.get('value', '').strip()
        
        if not field:
            return Response({'error': "Le champ 'field' est requis."}, status=400)
            
        import re
        if field == 'email':
            if not value:
                return Response({'valid': False, 'error': "L'email est requis."}, status=200)
            
            if not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', value):
                return Response({'valid': False, 'error': "Format d'email invalide."}, status=200)
                
            if Compte.objects.filter(email__iexact=value).exists():
                return Response({'valid': False, 'error': "Un compte existe déjà avec cet email."}, status=200)
                
            from ..utils import check_email_existence
            is_valid, err_msg = check_email_existence(value)
            if not is_valid:
                return Response({'valid': False, 'error': err_msg}, status=200)
                
            return Response({'valid': True}, status=200)
            
        elif field == 'username':
            if not value:
                return Response({'valid': False, 'error': "Le nom d'utilisateur est requis."}, status=200)
            if len(value) < 3:
                return Response({'valid': False, 'error': "Le nom d'utilisateur doit contenir au moins 3 caractères."}, status=200)
            if not re.match(r'^[a-zA-Z0-9_.-]+$', value):
                return Response({'valid': False, 'error': "Le nom d'utilisateur ne peut contenir que des lettres, chiffres, tirets, underscores ou points."}, status=200)
            if Compte.objects.filter(username__iexact=value).exists():
                return Response({'valid': False, 'error': "Ce nom d'utilisateur est déjà pris."}, status=200)
            return Response({'valid': True}, status=200)
            
        elif field == 'telephone':
            if not value:
                return Response({'valid': False, 'error': "Le numéro de téléphone est requis."}, status=200)
            clean_phone = re.sub(r'[^\d+]', '', value)
            if len(clean_phone) < 8:
                return Response({'valid': False, 'error': "Le numéro de téléphone doit contenir au moins 8 chiffres."}, status=200)
            if Compte.objects.filter(telephone=value).exists():
                return Response({'valid': False, 'error': "Ce numéro de téléphone est déjà utilisé par un autre compte."}, status=200)
            return Response({'valid': True}, status=200)
            
        return Response({'error': f"Validation non supportée pour le champ '{field}'."}, status=400)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAdminUser])
    def broadcast_update(self, request):
        """
        Envoie une notification de mise à jour à tous les utilisateurs connectés.
        """
        version = request.data.get('version', '1.0.0')
        message = request.data.get('message', 'Une nouvelle mise à jour est disponible.')
        download_link = request.data.get('download_link', '')
        
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            "all_users",
            {
                "type": "app_update",
                "version": version,
                "message": message,
                "download_link": download_link
            }
        )
        return Response({"message": "Notification de mise à jour envoyée à tous les utilisateurs en temps réel."})

    @action(detail=False, methods=['post'])
    def google(self, request):
        """
        Connexion / inscription via Google.
        Le frontend envoie le `id_token` obtenu après la connexion Google.
        On le vérifie auprès de Google, puis on connecte le compte existant
        (retrouvé par email) ou on en crée un nouveau (type 'client' par défaut).
        """
        token = request.data.get('id_token') or request.data.get('credential')
        if not token:
            return Response({'error': "Token Google manquant."}, status=400)

        if not settings.GOOGLE_CLIENT_ID:
            logger.error("GOOGLE_CLIENT_ID n'est pas configuré côté serveur.")
            return Response(
                {'error': "La connexion Google n'est pas configurée sur le serveur."},
                status=500
            )

        try:
            idinfo = google_id_token.verify_oauth2_token(
                token, google_requests.Request()
            )
            aud = idinfo.get('aud')
            allowed_audiences = [
                settings.GOOGLE_CLIENT_ID,
                '933749606851-jhheujg0vcb1c3ean6qn6m828n025g87.apps.googleusercontent.com',
                '933749606851-ch56d7n65sempm0v3t9oif85245b7clr.apps.googleusercontent.com',
                '1011767823412-1iqhtsgmjkn9npaatsv7013foq2l1qiv.apps.googleusercontent.com',
                '1011767823412-9bp177ucmrk0atmoqq200o592p3n0cga.apps.googleusercontent.com',
                '1011767823412-1mdeue1ge577b2hqib9jj3fcpqv8nbc4.apps.googleusercontent.com',
            ]
            if aud not in allowed_audiences and not (aud and (aud.startswith('933749606851-') or aud.startswith('1011767823412-'))):
                logger.error(f"Google auth error: audience client ID non autorisée: {aud}")
                return Response({'error': "Audience Google non autorisée."}, status=400)
        except ValueError as e:
            logger.error(f"Google auth ValueError: {e}")
            return Response({'error': "Token Google invalide ou expiré."}, status=400)

        email = idinfo.get('email')
        if not email:
            return Response({'error': "Impossible de récupérer l'email Google."}, status=400)
        if idinfo.get('email_verified') is False:
            return Response({'error': "Cet email Google n'est pas vérifié."}, status=400)

        type_compte_demande = request.data.get('type_compte', 'client')

        compte = Compte.objects.filter(email=email).first()
        is_new_account = False
        if not compte:
            is_new_account = True
            # Génère un username unique à partir de l'email
            base_username = email.split('@')[0]
            username = base_username
            suffix = 1
            while Compte.objects.filter(username=username).exists():
                username = f"{base_username}{suffix}"
                suffix += 1

            compte = Compte(
                username=username,
                email=email,
                first_name=idinfo.get('given_name', ''),
                last_name=idinfo.get('family_name', ''),
                type_compte='prestataire' if type_compte_demande == 'prestataire' else 'client',
                telephone='',
                adresse='',
            )
            compte.set_unusable_password()  # pas de mot de passe, connexion Google uniquement
            compte.save()

            if compte.type_compte == 'prestataire':
                Prestataire.objects.get_or_create(user=compte, defaults={'specialite': ''})
            else:
                Client.objects.get_or_create(user=compte)

        refresh = RefreshToken.for_user(compte)
        return Response({
            'access':  str(refresh.access_token),
            'refresh': str(refresh),
            'user':    CompteSerializer(compte).data,
            'is_new':  is_new_account,
        })

    @action(detail=False, methods=['post'], url_path='forgot-password')
    def forgot_password(self, request):
        """
        Demande de réinitialisation du mot de passe.
        Envoie un email avec un lien sécurisé valable 1h.
        """
        email = (request.data.get('email') or '').strip().lower()
        if not email:
            return Response({'error': 'Adresse email requise.'}, status=400)

        # Always return success (security: don't reveal if email exists)
        user = Compte.objects.filter(email__iexact=email).first()
        if user:
            from django.contrib.auth.tokens import default_token_generator
            from django.utils.encoding import force_bytes
            from django.utils.http import urlsafe_base64_encode
            from django.core.mail import send_mail
            from django.conf import settings as dj_settings

            uid   = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)

            frontend_url = getattr(dj_settings, 'FRONTEND_URL', 'https://apk-back.onrender.com')
            reset_link   = f"{frontend_url}/#/reset-password/{uid}/{token}/"

            subject = "🔑 Service Market – Réinitialisation de votre mot de passe"
            body = (
                f"Bonjour {user.first_name or user.username},\n\n"
                f"Vous avez demandé la réinitialisation de votre mot de passe Service Market.\n\n"
                f"Cliquez sur le lien ci-dessous pour choisir un nouveau mot de passe (lien valable 1 heure) :\n"
                f"👉 {reset_link}\n\n"
                f"Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet email.\n\n"
                f"L'équipe Service Market"
            )
            try:
                resend_success = False
                if getattr(dj_settings, 'RESEND_API_KEY', ''):
                    from ..utils import send_resend_email
                    html_body = (
                        f"<div style='font-family: sans-serif; line-height: 1.5; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 20px; border-radius: 8px;'>"
                        f"  <h2 style='color: #2b6cb0; text-align: center;'>Service Market</h2>"
                        f"  <p>Bonjour <strong>{user.first_name or user.username}</strong>,</p>"
                        f"  <p>Vous avez demandé la réinitialisation de votre mot de passe Service Market.</p>"
                        f"  <p style='text-align: center; margin: 30px 0;'>"
                        f"    <a href='{reset_link}' style='background-color: #2b6cb0; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;'>Réinitialiser mon mot de passe</a>"
                        f"  </p>"
                        f"  <p style='color: #666; font-size: 0.9em;'>Ce lien est valable pendant 1 heure. Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email en toute sécurité.</p>"
                        f"  <hr style='border: none; border-top: 1px solid #eee; margin: 20px 0;'>"
                        f"  <p style='font-size: 0.8em; color: #999; text-align: center;'>L'équipe Service Market</p>"
                        f"</div>"
                    )
                    resend_success = send_resend_email(subject, body, html_body, user.email)
                
                if not resend_success:
                    send_mail(subject, body, dj_settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=True)
                    logger.info(f"[PasswordReset] Email envoyé via Django send_mail à {user.email}")
                else:
                    logger.info(f"[PasswordReset] Email envoyé via Resend à {user.email}")
            except Exception as e:
                logger.error(f"[PasswordReset] Échec envoi email : {e}")

        return Response({'success': "Si cette adresse email est associée à un compte, vous recevrez un lien de réinitialisation dans quelques minutes."})

    @action(detail=False, methods=['post'], url_path='reset-password')
    def reset_password(self, request):
        """
        Confirmation du nouveau mot de passe via uid + token.
        """
        uid      = request.data.get('uid', '')
        token    = request.data.get('token', '')
        password = request.data.get('password', '')

        if not (uid and token and password):
            return Response({'error': 'uid, token et password sont requis.'}, status=400)

        if len(password) < 8:
            return Response({'error': 'Le mot de passe doit contenir au moins 8 caractères.'}, status=400)

        try:
            from django.utils.encoding import force_str
            from django.utils.http import urlsafe_base64_decode
            from django.contrib.auth.tokens import default_token_generator

            pk   = force_str(urlsafe_base64_decode(uid))
            user = Compte.objects.get(pk=pk)
        except Exception:
            return Response({'error': 'Lien invalide ou expiré.'}, status=400)

        if not default_token_generator.check_token(user, token):
            return Response({'error': 'Ce lien de réinitialisation a expiré ou est invalide.'}, status=400)

        user.set_password(password)
        user.save()
        logger.info(f"[PasswordReset] Mot de passe réinitialisé pour {user.username}")
        return Response({'success': 'Votre mot de passe a été réinitialisé avec succès. Vous pouvez maintenant vous connecter.'})


# ── Compte ───────────────────────────────────────────────────────
class CompteViewSet(viewsets.ModelViewSet):
    queryset = Compte.objects.all()
    serializer_class = CompteSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        if self.action in ['update', 'partial_update']:
            return CompteUpdateSerializer
        return CompteSerializer

    def get_object(self):
        pk = self.kwargs.get('pk')
        if pk == 'me':
            user = self.request.user
            if not user or user.is_anonymous:
                from rest_framework.exceptions import NotAuthenticated
                raise NotAuthenticated("Vous devez être authentifié pour accéder à votre profil.")
            return user
        return super().get_object()

    def get_permissions(self):
        # Lecture (list/retrieve) : avant, ouverte à tout le monde (AllowAny via
        # IsAuthenticatedOrReadOnly), ce qui exposait publiquement l'email, le
        # téléphone et l'adresse de tous les comptes. Le frontend n'utilise
        # jamais cette liste complète en dehors de l'admin (/admin/all_comptes/),
        # donc on la réserve aux admins. /comptes/me/ passe par get_object et
        # reste donc accessible à tout utilisateur connecté pour son propre profil.
        if self.action == 'list':
            return [permissions.IsAdminUser()]
        return [permissions.IsAuthenticated()]

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance != request.user and not request.user.is_staff:
            return Response({'error': "Vous ne pouvez consulter que votre propre compte."}, status=403)
        return super().retrieve(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance != request.user and not request.user.is_staff:
            return Response({'error': "Vous ne pouvez modifier que votre propre compte."}, status=403)
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance != request.user and not request.user.is_staff:
            return Response({'error': "Vous ne pouvez modifier que votre propre compte."}, status=403)
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance != request.user and not request.user.is_staff:
            return Response({'error': "Vous ne pouvez supprimer que votre propre compte."}, status=403)
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def souscrire_abonnement_client(self, request):
        """Allows a client to purchase or upgrade/downgrade their subscription pack (Drive)"""
        try:
            client = Client.objects.select_related('user').get(user=request.user)
        except Client.DoesNotExist:
            return Response({'error': 'Profil client non trouvé.'}, status=404)

        plan = request.data.get('plan')
        if plan not in ['gratuit', 'drive']:
            return Response({'error': "Plan invalide. Choisissez 'gratuit' ou 'drive'."}, status=400)

        from django.utils import timezone
        client = expirer_abonnement_client_si_necessaire(client)

        if plan == 'gratuit':
            client.type_abonnement = 'gratuit'
            client.date_expiration_abonnement = None
            client.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])
            
            try:
                create_notification(
                    request.user,
                    "Votre pack Drive a été résilié. Vous êtes repassé sur la formule gratuite.",
                    "compte"
                )
            except Exception:
                pass
                
            return Response(CompteSerializer(request.user, context={'request': request}).data)

        # Activating plan Drive
        phone_number = request.data.get('phone_number')
        network = request.data.get('network')
        cost = 1500
        identifier = f"SUB-DRV-{uuid.uuid4().hex[:12].upper()}"

        # ── MODE SIMULATION (DEBUG ou SIMULATE_PAYMENTS) ──────────
        if settings.DEBUG or getattr(settings, 'SIMULATE_PAYMENTS', False):
            expiration = timezone.now() + timezone.timedelta(days=30)
            client.type_abonnement = 'drive'
            client.date_expiration_abonnement = expiration
            client.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])

            # Create Paiement record for the client's pack drive subscription
            from ..models import Paiement
            Paiement.objects.create(
                reservation=None,
                prestataire=None,
                client=client,
                type_abonnement_vise='drive',
                montant_total=cost,
                montant_prestataire=0,
                montant_frais=cost,  # 100% is platform revenue
                statut='confirme',
                methode=network.lower() if network else 'flooz',
                telephone=phone_number or client.user.telephone or '',
                transaction_ref=identifier,
                tx_reference_paygate=f'SIM-{identifier}',
            )

            try:
                create_notification(
                    request.user,
                    "Félicitations ! Votre pack Drive a été activé avec succès pour 30 jours (limite de 10 réservations par jour active).",
                    "compte"
                )
            except Exception:
                pass

            return Response(CompteSerializer(request.user, context={'request': request}).data)

        # ── PRODUCTION MODE : PayGate API ──
        if not phone_number:
            return Response({"error": "Numéro de téléphone requis pour le paiement."}, status=400)

        try:
            pg_response = requests.post(
                "https://paygateglobal.com/api/v1/pay",
                json={
                    "auth_token":   settings.PAYGATE_TOKEN,
                    "phone_number": phone_number,
                    "amount":       cost,
                    "network":      network.upper() if network else "TMONEY",
                    "identifier":   identifier,
                    "description":  "Abonnement Pack Drive Client",
                },
                timeout=15
            )
            logger.info(f"PayGate response (client sub) status: {pg_response.status_code}, content: {pg_response.text}")
            pg_data = pg_response.json()
        except Exception as e:
            logger.error(f"Erreur reseau/JSON Paygate (client sub): {str(e)}")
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

        # Save pending payment
        try:
            from ..models import Paiement
            Paiement.objects.create(
                reservation=None,
                prestataire=None,
                client=client,
                type_abonnement_vise='drive',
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
            logger.error(f"Erreur lors de la création du paiement pending client sub: {str(e)}", exc_info=True)
            return Response({"error": "Erreur interne lors de l'enregistrement du paiement."}, status=500)

        return Response({
            "status": "pending",
            "tx_reference": pg_data.get('tx_reference'),
            "identifier": identifier,
            "message": "Paiement initié avec succès, en attente de validation."
        })


# ── Categorie ────────────────────────────────────────────────────
