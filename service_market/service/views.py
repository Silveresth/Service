from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.db.models import F, Sum, Count, Avg, FloatField, ExpressionWrapper, Value
from django.db.models.functions import Cast, Radians, Sin, Cos, ASin, Sqrt
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

from .models import Compte, Client, Prestataire, Service, Reservation, Paiement, Evaluation, Categorie, Atelier, Message, Notification, DemandeRetrait, AbonnementSouscription, FCMDevice
from .serializers import (
    CompteSerializer, CompteUpdateSerializer, RegisterClientSerializer, RegisterPrestataireSerializer,
    ServiceSerializer, ReservationSerializer, PaiementSerializer,
    EvaluationSerializer, CategorieSerializer, AtelierSerializer, PrestataireSerializer,
    MessageSerializer, NotificationSerializer, DemandeRetraitSerializer, SignalementSerializer, FavoriSerializer
)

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
from django.http import JsonResponse


from .utils_notifications import create_notification, send_notification_ws, send_fcm_push

from google.oauth2 import id_token as google_id_token
from google.auth.transport import requests as google_requests


def expirer_abonnement_si_necessaire(prestataire):
    """Vérifie si le plan actuellement ACTIF du prestataire (Pro/Prestige) a
    dépassé sa date d'expiration, et si oui le repasse à Gratuit.

    Nettoie aussi les souscriptions payées (AbonnementSouscription) qui ont
    expiré : chaque forfait payant (Pro, Prestige) est mémorisé séparément,
    donc l'expiration de l'un n'affecte jamais l'autre — un prestataire peut
    avoir Pro ET Prestige payés en même temps et basculer librement entre eux.
    À appeler avant toute lecture/décision basée sur l'abonnement."""
    from django.utils import timezone

    champs_modifies = []

    if (
        prestataire.type_abonnement in ['pro', 'prestige']
        and prestataire.date_expiration_abonnement
        and prestataire.date_expiration_abonnement < timezone.now()
    ):
        prestataire.type_abonnement = 'gratuit'
        prestataire.date_expiration_abonnement = None
        champs_modifies += ['type_abonnement', 'date_expiration_abonnement']

    if champs_modifies:
        prestataire.save(update_fields=champs_modifies)

    prestataire.souscriptions_abonnement.filter(date_expiration__lt=timezone.now()).delete()

    return prestataire


def expirer_abonnement_client_si_necessaire(client):
    """Vérifie si le plan actuellement ACTIF du client (Drive) a
    dépassé sa date d'expiration, et si oui le repasse à Gratuit."""
    from django.utils import timezone
    if (
        client.type_abonnement == 'drive'
        and client.date_expiration_abonnement
        and client.date_expiration_abonnement < timezone.now()
    ):
        client.type_abonnement = 'gratuit'
        client.date_expiration_abonnement = None
        client.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])
    return client


def get_souscription_valide(prestataire, plan):
    """Retourne la souscription payée encore valide (non expirée) du
    prestataire pour CE plan précis, ou None si elle n'existe pas / a
    expiré. Utilisé pour permettre une réactivation gratuite d'un forfait
    déjà payé, indépendamment des autres forfaits éventuellement possédés."""
    from django.utils import timezone
    try:
        sub = prestataire.souscriptions_abonnement.get(type_abonnement=plan)
    except AbonnementSouscription.DoesNotExist:
        return None
    if sub.date_expiration and sub.date_expiration > timezone.now():
        return sub
    return None


def enregistrer_paiement_abonnement(prestataire, plan, expiration):
    """Active un plan payant (Pro/Prestige) pour le prestataire et mémorise
    ce paiement UNIQUEMENT pour ce plan, sans jamais effacer la souscription
    d'un autre plan déjà payé (contrairement à l'ancien système à slot
    unique)."""
    AbonnementSouscription.objects.update_or_create(
        prestataire=prestataire,
        type_abonnement=plan,
        defaults={'date_expiration': expiration},
    )
    prestataire.type_abonnement = plan
    prestataire.date_expiration_abonnement = expiration
    prestataire.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])


class LoginRateThrottle(ScopedRateThrottle):
    """Throttle dédié à login/register/google : scope='login' (voir settings.DEFAULT_THROTTLE_RATES)."""
    scope = 'login'

    def allow_request(self, request, view):
        view.throttle_scope = self.scope
        return super().allow_request(request, view)


class ChatbotRateThrottle(ScopedRateThrottle):
    """Throttle dédié au chatbot IA : scope='chatbot' (appel API externe payant)."""
    scope = 'chatbot'

    def allow_request(self, request, view):
        view.throttle_scope = self.scope
        return super().allow_request(request, view)

# ── Auth ─────────────────────────────────────────────────────────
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
                
            from .utils import check_email_existence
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
                    from .utils import send_resend_email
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

        # Activating plan Drive (simulate immediate activation or via transaction)
        expiration = timezone.now() + timezone.timedelta(days=30)
        client.type_abonnement = 'drive'
        client.date_expiration_abonnement = expiration
        client.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])

        # Create Paiement record for the client's pack drive subscription
        from .models import Paiement
        import uuid
        Paiement.objects.create(
            reservation=None,
            prestataire=None,
            type_abonnement_vise='drive',
            montant_total=1500,
            montant_prestataire=0,
            montant_frais=1500,  # 100% is platform revenue
            statut='confirme',
            methode='flooz',
            telephone=client.telephone or '',
            transaction_ref=f"SUB-DRV-{uuid.uuid4().hex[:12].upper()}",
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


# ── Categorie ────────────────────────────────────────────────────
class CategorieViewSet(viewsets.ModelViewSet):
    queryset = Categorie.objects.all()
    serializer_class = CategorieSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [permissions.IsAdminUser()]


# ── Service ──────────────────────────────────────────────────────
class ServiceViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        qs = Service.objects.select_related('categorie', 'prestataire__user').all()
        
        # Filtrer par prestataire si le paramètre est fourni
        prestataire_id = self.request.query_params.get('prestataire')
        if prestataire_id:
            qs = qs.filter(prestataire_id=prestataire_id)
            
        # Filtrer par catégorie si le paramètre est fourni
        categorie_id = self.request.query_params.get('categorie')
        if categorie_id:
            qs = qs.filter(categorie_id=categorie_id)
            
        # Recherche textuelle intelligente
        q = self.request.query_params.get('search')
        if q:
            # Récupérer tous les services pour effectuer le filtrage intelligent en Python
            all_services = list(qs)
            matching_ids = []
            
            import unicodedata
            def normalize_text(text):
                if not text:
                    return ""
                normalized = unicodedata.normalize('NFD', text)
                stripped = "".join(c for c in normalized if unicodedata.category(c) != 'Mn')
                return stripped.lower().replace('-', ' ').replace("'", ' ')

            q_norm = normalize_text(q)
            q_words = [w for w in q_norm.split(' ') if len(w) >= 3]

            def word_root_match(a, b):
                if not a or not b:
                    return False
                if a == b:
                    return True
                shortest = min(len(a), len(b))
                if shortest < 4:
                    return False
                common = 0
                for ca, cb in zip(a, b):
                    if ca != cb:
                        break
                    common += 1
                return common >= 5 or (common >= 4 and common >= shortest - 1)

            def texte_correspond_a(mot_reference_norm, texte_norm, mots_texte):
                if not mot_reference_norm:
                    return False
                if mot_reference_norm in texte_norm or texte_norm in mot_reference_norm:
                    return True
                for mot_ref in mot_reference_norm.split(' '):
                    if len(mot_ref) < 4:
                        continue
                    if any(word_root_match(mot_ref, w) for w in mots_texte):
                        return True
                return False

            CATEGORY_SYNONYMS = {
                "plomberie": ["plombier", "plombiers", "plomberie", "fuite", "tuyau", "tuyauterie", "robinet", "wc", "douche"],
                "electricite": ["electricien", "electriciens", "electricite", "courant", "panne", "cable", "prise", "ampoule", "compteur"],
                "menage": ["menage", "nettoyage", "propre", "balayer", "lessive", "lavage", "nettoyer", "proprete"],
                "menuiserie": ["menuisier", "menuisiers", "menuiserie", "bois", "porte", "table", "chaise", "meuble", "lit"],
                "informatique": ["informaticien", "informaticiens", "informatique", "ordinateur", "pc", "reparation", "logiciel", "depannage", "reseau"],
                "mecanique": ["mecanicien", "mecaniciens", "mecanique", "voiture", "moto", "panne", "moteur", "garage", "frein"],
                "coiffure": ["coiffeur", "coiffeuse", "coiffeuses", "coiffeurs", "coiffure", "tresses", "cheveux", "tresse", "maquillage", "ongles", "esthetique"],
                "peinture": ["peintre", "peintres", "peinture", "peintures", "peindre", "badigeon", "badigeonner", "mur", "murs", "facade", "facades", "decoration", "laque", "enduit"],
                "maconnerie": ["macon", "macons", "maconnerie", "beton", "ciment", "construction", "chantier", "carrelage"],
                "climatisation": ["climatiseur", "climatiseurs", "climatisation", "clim", "froid", "frigoriste", "refrigerateur", "congelateur"],
            }

            # Trouver les catégories correspondantes via les synonymes
            matched_synonym_categories = []
            for cat_name, synonyms in CATEGORY_SYNONYMS.items():
                if any(word_root_match(syn, w) for syn in synonyms for w in q_words) or any(syn in q_norm for syn in synonyms):
                    matched_synonym_categories.append(cat_name)

            for s in all_services:
                s_nom_norm = normalize_text(s.nom)
                s_desc_norm = normalize_text(s.description)
                s_cat_norm = normalize_text(s.categorie.nom if s.categorie else "")
                s_pres_norm = normalize_text(s.prestataire.specialite if s.prestataire else "")

                # 1. Match direct ou racine sur nom/description
                if texte_correspond_a(s_nom_norm, q_norm, q_words) or texte_correspond_a(s_desc_norm, q_norm, q_words):
                    matching_ids.append(s.id)
                    continue

                # 2. Match sur catégorie
                if s_cat_norm and texte_correspond_a(s_cat_norm, q_norm, q_words):
                    matching_ids.append(s.id)
                    continue

                # 3. Match sur spécialité prestataire
                if s_pres_norm and texte_correspond_a(s_pres_norm, q_norm, q_words):
                    matching_ids.append(s.id)
                    continue

                # 4. Match via les synonymes de catégorie
                if s_cat_norm and any(texte_correspond_a(cat, s_cat_norm, [w for w in s_cat_norm.split(' ') if len(w) >= 3]) for cat in matched_synonym_categories):
                    matching_ids.append(s.id)
                    continue

            qs = qs.filter(id__in=matching_ids)
            
        return qs



    def perform_create(self, serializer):
        prestataire, created = Prestataire.objects.get_or_create(user=self.request.user)
        if created:
            logger.info(f"Created missing Prestataire profile for user {self.request.user.username}")
        
        # Enforce subscription plan limits
        current_count = Service.objects.filter(prestataire=prestataire).count()
        plan = prestataire.type_abonnement
        limit = 3
        if plan == 'pro':
            limit = 10
        elif plan == 'prestige':
            limit = 1000  # Virtual unlimited
            
        if current_count >= limit:
            raise serializers.ValidationError({
                'error': f"Limite de services atteinte pour votre forfait {plan.upper()} ({limit} services maximum). Veuillez mettre à niveau votre abonnement."
            })
            
        service = serializer.save(prestataire=prestataire)
        
        # Enregistrer les images additionnelles
        from .models import ServiceImage
        images_data = self.request.FILES.getlist('uploaded_images')
        for img in images_data:
            ServiceImage.objects.create(service=service, image=img)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Vous ne pouvez modifier que vos propres services'}, status=403)
            
        response = super().update(request, *args, **kwargs)
        
        # Gérer les images additionnelles
        from .models import ServiceImage
        if request.data.get('clear_gallery') == 'true' or request.data.get('clear_gallery') is True:
            instance.images.all().delete()
            
        images_data = request.FILES.getlist('uploaded_images')
        for img in images_data:
            ServiceImage.objects.create(service=instance, image=img)
            
        return response

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Vous ne pouvez supprimer que vos propres services'}, status=403)
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def supprimer_image(self, request, pk=None):
        """Supprime une image spécifique de la galerie du service"""
        service = self.get_object()
        if service.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Non autorisé'}, status=403)
            
        image_id = request.data.get('image_id')
        if not image_id:
            return Response({'error': "Veuillez fournir image_id"}, status=400)
            
        from .models import ServiceImage
        try:
            img = service.images.get(id=image_id)
            img.delete()
            return Response({'message': 'Image supprimée avec succès'}, status=200)
        except ServiceImage.DoesNotExist:
            return Response({'error': 'Image non trouvée'}, status=404)

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def mes_services(self, request):
        try:
            prestataire = Prestataire.objects.get(user=request.user)
            services = Service.objects.filter(prestataire=prestataire)
            return Response(ServiceSerializer(services, many=True).data)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)

    @action(detail=False, methods=['get'], url_path='fomo', permission_classes=[permissions.AllowAny])
    def fomo_activities(self, request):
        """Retourne une liste d'activités réelles de la plateforme pour créer un effet FOMO"""
        import random
        from .models import Evaluation, Reservation, Prestataire, Service
        
        activities = []
        
        # 1. Évaluations réelles
        try:
            evals = Evaluation.objects.select_related('reservation__service', 'reservation__client__user').order_by('-id')[:5]
            for ev in evals:
                client_name = ev.reservation.client.user.get_full_name() or ev.reservation.client.user.username
                service_nom = ev.reservation.service.nom if ev.reservation.service else "Service"
                note_stars = "★" * int(ev.note)
                activities.append({
                    "msg": f"Évaluation : {client_name} a noté {ev.note}/5 ({note_stars}) pour le service '{service_nom}' !",
                    "type": "evaluation",
                    "icon": "bi-star-fill"
                })
        except Exception:
            pass
            
        # 2. Réservations réelles
        try:
            res = Reservation.objects.select_related('service', 'client__user').order_by('-id')[:5]
            neighborhoods = ["Agoè", "Tokoin", "Bè", "Nouveau Port", "Sogbossito", "Kégué", "Adidogomé", "Amoutivé"]
            for r in res:
                service_nom = r.service.nom if r.service else "un service"
                quartier = random.choice(neighborhoods)
                activities.append({
                    "msg": f"Une réservation pour le service '{service_nom}' vient d'être initiée à {quartier} !",
                    "type": "reservation",
                    "icon": "bi-calendar-check-fill"
                })
        except Exception:
            pass
            
        # 3. Artisans vérifiés récents
        try:
            verified_pros = Prestataire.objects.filter(statut_verification='verifie').select_related('user').order_by('-id')[:5]
            for pro in verified_pros:
                name = pro.user.get_full_name() or pro.user.username
                activities.append({
                    "msg": f"Confiance : L'artisan {name} ({pro.specialite or 'Artisan'}) a validé ses documents KYC !",
                    "type": "trust",
                    "icon": "bi-patch-check-fill"
                })
        except Exception:
            pass

        # 4. Services récemment créés
        try:
            servs = Service.objects.select_related('categorie', 'prestataire__user').order_by('-id')[:5]
            for s in servs:
                pro_name = s.prestataire.user.get_full_name() or s.prestataire.user.username
                activities.append({
                    "msg": f"Nouveau service : '{s.nom}' proposé par {pro_name} dans la catégorie {s.categorie.nom} !",
                    "type": "mission",
                    "icon": "bi-lightning-charge-fill"
                })
        except Exception:
            pass

        # Si pas assez de données réelles, ajouter des données de secours
        if len(activities) < 4:
            fallbacks = [
                { "msg": "Un service de peinture complète a été réservé récemment à Tokoin !", "type": "reservation", "icon": "bi-calendar-check-fill" },
                { "msg": "Évaluation : Un prestataire en Électricité a reçu une note de 5/5 !", "type": "evaluation", "icon": "bi-star-fill" },
                { "msg": "Une réservation vient d'être complétée pour un service de maçonnerie !", "type": "reservation", "icon": "bi-calendar-check-fill" },
                { "msg": "Un entretien de climatiseurs a été effectué avec succès à Sogbossito !", "type": "mission", "icon": "bi-check-circle-fill" },
                { "msg": "Un dépannage express en plomberie a été validé à Agoè !", "type": "mission", "icon": "bi-lightning-charge-fill" },
                { "msg": "Populaire : 14 demandes de plomberie ont été initiées ce matin à Lomé !", "type": "trend", "icon": "bi-graph-up" },
                { "msg": "Service Actif : La catégorie Peinture fait partie des services les plus consultés !", "type": "trend", "icon": "bi-fire" },
                { "msg": "Une réservation de dépannage a été confirmée par un client !", "type": "payment", "icon": "bi-credit-card-fill" },
                { "msg": "Nouveau : Un artisan vient d'ajouter de nouvelles réalisations à son portfolio !", "type": "portfolio", "icon": "bi-image" },
                { "msg": "Confiance : 100% des électriciens disponibles sont certifiés !", "type": "trust", "icon": "bi-shield-fill-check" }
            ]
            activities.extend(fallbacks)
            
        random.shuffle(activities)
        return Response(activities[:15])


# ── Prestataire ──────────────────────────────────────────────────
class PrestataireViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PrestataireSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        # Exclure les administrateurs (is_staff = True) de la liste publique des prestataires
        queryset = Prestataire.objects.select_related('user').filter(user__is_staff=False)
        statut = self.request.query_params.get('statut_verification')
        if statut == 'verifie':
            from django.db.models import Q
            from django.utils import timezone
            now = timezone.now()
            queryset = queryset.filter(
                Q(statut_verification='verifie') |
                Q(
                    Q(type_abonnement__in=['pro', 'prestige']) &
                    (Q(date_expiration_abonnement__isnull=True) | Q(date_expiration_abonnement__gt=now))
                )
            )
        elif statut:
            queryset = queryset.filter(statut_verification=statut)
        return queryset

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def souscrire_abonnement(self, request):
        """Allows a provider to purchase or upgrade/downgrade their subscription plan"""
        try:
            prestataire = Prestataire.objects.select_related('user').get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': 'Profil prestataire non trouvé.'}, status=404)

        plan = request.data.get('plan')
        if plan not in ['gratuit', 'pro', 'prestige']:
            return Response({'error': "Plan invalide. Choisissez 'gratuit', 'pro' ou 'prestige'."}, status=400)

        from django.utils import timezone

        prestataire = expirer_abonnement_si_necessaire(prestataire)

        # Downgrading to Gratuit is free and immediate. On NE réinitialise PAS
        # abonnement_paye_type / abonnement_paye_expiration : le prestataire a
        # déjà payé cette période, on garde donc le souvenir de ce plan payant
        # pour lui permettre de le réactiver gratuitement plus tard, tant que
        # sa période de 30 jours n'est pas terminée.
        if plan == 'gratuit':
            prestataire.type_abonnement = 'gratuit'
            prestataire.date_expiration_abonnement = None
            prestataire.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])
            
            try:
                create_notification(
                    request.user,
                    "Votre abonnement a été mis en veille sur la formule gratuite. "
                    "Vous pourrez réactiver votre formule payante sans frais tant qu'elle reste valide.",
                    "compte"
                )
            except Exception:
                pass
                
            return Response(PrestataireSerializer(prestataire, context={'request': request}).data)

        # Réactivation gratuite : CE plan précis a déjà été payé et sa
        # période de 30 jours n'est pas encore écoulée -> on ne débite pas
        # à nouveau. Ceci n'affecte ni ne dépend d'un autre plan déjà payé.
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

            return Response(PrestataireSerializer(prestataire, context={'request': request}).data)

        # Subscription costs
        costs = {
            'pro': 5000,
            'prestige': 15000
        }
        cost = costs[plan]

        if prestataire.solde < cost:
            return Response({
                'error': f"Solde insuffisant. Le coût de l'abonnement {plan.upper()} est de {cost:,} FCFA. "
                         f"Votre solde actuel est de {float(prestataire.solde):,} FCFA. "
                         f"Vous pouvez recharger votre solde, ou payer directement par Mobile Money "
                         f"(Flooz / Mix by Yas) via l'option 'Payer par Mobile Money'."
            }, status=400)

        # Deduct cost from balance and set subscription parameters
        from django.db import transaction
        import uuid
        from .models import Paiement
        with transaction.atomic():
            prestataire = Prestataire.objects.select_for_update().get(id=prestataire.id)
            expiration = timezone.now() + timezone.timedelta(days=30)
            prestataire.solde -= cost
            prestataire.save(update_fields=['solde'])
            enregistrer_paiement_abonnement(prestataire, plan, expiration)

            # Record the subscription purchase in Paiement table
            Paiement.objects.create(
                prestataire=prestataire,
                type_abonnement_vise=plan,
                montant_total=cost,
                montant_prestataire=0,
                montant_frais=cost,  # 100% is kept as platform fee/revenue
                statut='confirme',
                methode='flooz',
                telephone=prestataire.numero_flooz or prestataire.numero_mix or '',
                transaction_ref=f"SUB-{uuid.uuid4().hex[:12].upper()}",
            )

        # Create notification for the provider
        try:
            create_notification(
                request.user,
                f"Félicitations ! Votre abonnement {plan.upper()} a été activé avec succès pour 30 jours (débit de {cost:,} FCFA de votre solde).",
                "compte"
            )
        except Exception:
            pass

        return Response(PrestataireSerializer(prestataire, context={'request': request}).data)

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def stats(self, request):
        """Prestataire analytics dashboard stats"""
        try:
            prestataire, created = Prestataire.objects.select_related('user').get_or_create(user=request.user)
            if created:
                logger.info(f"Created missing Prestataire profile for user {request.user.username}")
        except Exception as e:
            logger.error(f"Prestataire profile error for {request.user.username}: {e}")
            return Response({'error': 'Profil prestataire non trouvé'}, status=404)

        prestataire = expirer_abonnement_si_necessaire(prestataire)

        from django.db.models import Count, Avg, Q, Sum
        from django.db.models.functions import TruncMonth
        from .serializers import PrestataireStatsSerializer
        
        # Total revenue (confirmed paiements)
        total_revenue = Paiement.objects.filter(
            reservation__service__prestataire=prestataire,
            statut='confirme'
        ).aggregate(revenue=Sum('montant_prestataire'))['revenue'] or 0
        
        # Reservations
        total_reservations = Reservation.objects.filter(service__prestataire=prestataire).count()
        confirmed_reservations = Reservation.objects.filter(
            service__prestataire=prestataire,
            statut__in=['confirmee', 'terminee']
        ).count()
        acceptance_rate = (confirmed_reservations / total_reservations * 100) if total_reservations else 0
        
        # Notes
        avg_note = Evaluation.objects.filter(
            reservation__service__prestataire=prestataire
        ).aggregate(avg=Avg('note'))['avg']
        nb_notes = Evaluation.objects.filter(
            reservation__service__prestataire=prestataire
        ).count()
        
        # Services count
        services_count = Service.objects.filter(prestataire=prestataire).count()
        
        # Ateliers count
        ateliers_count = Atelier.objects.filter(prestataire=prestataire).count()
        
        # Category avg revenue (competitor benchmark)
        prestataire_category = Service.objects.filter(prestataire=prestataire).first()
        category_avg_revenue = 0
        if prestataire_category:
            category_avg_revenue = Paiement.objects.filter(
                reservation__service__categorie=prestataire_category.categorie,
                statut='confirme'
            ).aggregate(avg=Avg('montant_prestataire'))['avg'] or 0
        
        # Monthly revenue (last 6 months) — toujours 6 mois glissants avec labels
        from datetime import date as _date

        _today = _date.today()
        _MOIS_FR = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc']

        # Récupérer tous les paiements avec leur mois
        _raw = Paiement.objects.filter(
            reservation__service__prestataire=prestataire,
            statut='confirme'
        ).annotate(month=TruncMonth('date_paiement')) \
         .values('month') \
         .annotate(rev=Sum('montant_prestataire'))

        _map = {}
        for _row in _raw:
            if _row['month']:
                _map[(_row['month'].year, _row['month'].month)] = float(_row['rev'] or 0)

        revenue_monthly = []
        monthly_labels = []
        
        curr_year = _today.year
        curr_month = _today.month
        
        months_list = []
        for _i in range(6):
            months_list.append((curr_year, curr_month))
            curr_month -= 1
            if curr_month == 0:
                curr_month = 12
                curr_year -= 1
                
        # Chronological order: oldest to newest
        months_list.reverse()

        for _year, _month in months_list:
            revenue_monthly.append(_map.get((_year, _month), 0.0))
            monthly_labels.append(_MOIS_FR[_month - 1])

        # Top 3 services — calcul du CA par service
        # Modèle:
        # - Reservation.service => Service (related_name='reservations')
        # - Reservation.paiement => Paiement (OneToOneField related_name='reservation_liee')
        # Donc: Service -> reservations -> paiement (via reservation_liee) -> montant_prestataire
        top_services = list(
            Service.objects.filter(prestataire=prestataire).annotate(
                revenue=Sum(
                    'reservations__paiement__montant_prestataire',
                    filter=Q(reservations__paiement__statut='confirme')
                )
            ).order_by('-revenue')[:3].values('nom', 'revenue')
        )
        top_services = [{'nom': s['nom'], 'revenue': float(s['revenue'] or 0)} for s in top_services]

        
        data = {
            'total_revenue': total_revenue,
            'total_reservations': total_reservations,
            'acceptance_rate': round(acceptance_rate, 1),
            'avg_note': round(float(avg_note or 0), 1) if avg_note else None,
            'nb_notes': nb_notes,
            'services_count': services_count,
            'ateliers_count': ateliers_count,
            'category_avg_revenue': category_avg_revenue,
            'revenue_monthly': revenue_monthly,
            'monthly_labels': monthly_labels,
            'top_services': top_services,
            'solde': float(prestataire.solde or 0),
            'statut_activite': prestataire.statut_activite,
            'portfolio': prestataire.portfolio.all(),
            'type_abonnement': prestataire.type_abonnement,
            'date_expiration_abonnement': prestataire.date_expiration_abonnement,
            'abonnement_paye_type': prestataire.abonnement_paye_type,
            'abonnement_paye_expiration': prestataire.abonnement_paye_expiration,
            'abonnements_payes': {
                s.type_abonnement: s.date_expiration
                for s in prestataire.souscriptions_abonnement.all()
            },
            'statut_verification': prestataire.statut_verification,
        }

        
        try:
            serializer = PrestataireStatsSerializer(data)
            return Response(serializer.data)
        except Exception as e:
            logger.exception(f"Stats serializer error: {e}")
            return Response(data, status=200)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def modifier_statut(self, request):
        """Met à jour le statut d'activité en temps réel du prestataire"""
        try:
            prestataire = Prestataire.objects.get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)
            
        nouveau_statut = request.data.get('statut_activite')
        if nouveau_statut not in ['disponible', 'occupe', 'hors_ligne']:
            return Response({'error': "Statut d'activité invalide."}, status=400)
            
        prestataire.statut_activite = nouveau_statut
        prestataire.save()
        return Response({
            'message': "Statut d'activité mis à jour",
            'statut_activite': prestataire.statut_activite
        }, status=200)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def ajouter_portfolio(self, request):
        """Ajoute des images de réalisations au portfolio du prestataire"""
        try:
            prestataire = Prestataire.objects.get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)
            
        from .models import PrestatairePortfolio
        images_data = request.FILES.getlist('uploaded_portfolio')
        description = request.data.get('description', '')
        
        portfolio_items = []
        for img in images_data:
            item = PrestatairePortfolio.objects.create(prestataire=prestataire, image=img, description=description)
            portfolio_items.append(item)
            
        from .serializers import PrestatairePortfolioSerializer
        return Response({
            'message': 'Images ajoutées au portfolio',
            'portfolio': PrestatairePortfolioSerializer(portfolio_items, many=True, context={'request': request}).data
        }, status=201)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def supprimer_portfolio(self, request):
        """Supprime une image du portfolio du prestataire"""
        try:
            prestataire = Prestataire.objects.get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)
            
        portfolio_id = request.data.get('portfolio_id')
        if not portfolio_id:
            return Response({'error': "Veuillez fournir portfolio_id"}, status=400)
            
        from .models import PrestatairePortfolio
        try:
            item = prestataire.portfolio.get(id=portfolio_id)
            item.delete()
            return Response({'message': 'Réalisation supprimée du portfolio'}, status=200)
        except PrestatairePortfolio.DoesNotExist:
            return Response({'error': 'Réalisation non trouvée'}, status=404)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def soumettre_kyc(self, request):
        """Soumettre les documents KYC du prestataire"""
        try:
            prestataire = Prestataire.objects.get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)
            
        identite = request.FILES.get('document_identite')
        certification = request.FILES.get('document_certification')
        
        if not identite and not certification:
            return Response({'error': 'Veuillez envoyer au moins un document (identité ou certification).'}, status=400)
            
        if identite:
            prestataire.document_identite = identite
        if certification:
            prestataire.document_certification = certification
            
        # --- Smile Identity Integration (Automated KYC & Liveness Check) ---
        liveness_verified = request.data.get('liveness_verified')
        biometric_score = request.data.get('biometric_confidence_score')
        ocr_extracted_data = request.data.get('ocr_extracted_data')
        
        is_auto_verified = False
        score_val = 0.0
        
        if liveness_verified == 'true' and biometric_score:
            try:
                score_val = float(biometric_score)
            except ValueError:
                score_val = 0.0
                
            if score_val >= 90.0:
                is_auto_verified = True
                
        if is_auto_verified:
            prestataire.statut_verification = 'verifie'
            # Automatic extraction & updating of Togo CNI / Passport details
            import json
            try:
                if ocr_extracted_data:
                    ocr_data = json.loads(ocr_extracted_data)
                    user = prestataire.user
                    modified_user = False
                    if ocr_data.get('firstname') and not user.first_name:
                        user.first_name = ocr_data['firstname']
                        modified_user = True
                    if ocr_data.get('lastname') and not user.last_name:
                        user.last_name = ocr_data['lastname']
                        modified_user = True
                    if modified_user:
                        user.save()
            except Exception as e:
                logger.warning(f"[SmileID OCR] Impossible de parser/enregistrer les donnees OCR : {e}")
        else:
            prestataire.statut_verification = 'en_cours'
            
        prestataire.save()
        
        from .models import Administrateur
        # Notify user and admins
        if is_auto_verified:
            create_notification(
                prestataire.user,
                f"Félicitations ! Vos documents KYC ont été vérifiés automatiquement par l'IA de Smile Identity (Score de confiance biométrique : {score_val}%). Votre badge 'Artisan vérifié' est maintenant actif !",
                'systeme'
            )
            # Notify admins of automated verification
            for admin_profile in Administrateur.objects.all():
                create_notification(
                    admin_profile.user,
                    f"Vérification automatique KYC réussie pour @{prestataire.user.username} via Smile Identity (Liveness check validé, Confiance : {score_val}%).",
                    'systeme'
                )
        else:
            # Fallback manual validation path
            for admin_profile in Administrateur.objects.all():
                create_notification(
                    admin_profile.user,
                    f"KYC soumis manuellement par le Prestataire {prestataire.user.username}. En attente de validation.",
                    'systeme'
                )
            
        return Response(PrestataireSerializer(prestataire, context={'request': request}).data)




def liberer_fonds_escrow(reservation):
    """Crédite le solde du prestataire (si paiement Mobile) ou déduit la commission de son solde virtuel (si paiement en Espèces)."""
    from django.db import transaction
    from django.db.models import F
    from .models import Prestataire, Paiement
    
    try:
        # Determine prestataire commission rate based on subscription (Standard/Gratuit: 10%, Pro: 3%, Prestige: 0%)
        prestataire = Prestataire.objects.get(id=reservation.service.prestataire_id)
        from .views import expirer_abonnement_si_necessaire
        prestataire = expirer_abonnement_si_necessaire(prestataire)
        plan = prestataire.type_abonnement
        
        commission_rate = 0.10  # standard/gratuit
        if plan == 'pro':
            commission_rate = 0.03
        elif plan == 'prestige':
            commission_rate = 0.00
            
        prix = float(reservation.montant)
        frais = round(prix * commission_rate, 2)
        montant_prestataire = round(prix - frais, 2)

        # --- Code promo fidélité : si appliqué, l'admin compense 10% du prix total ---
        # La réduction de 10% est prise du solde admin pour compléter ce que reçoit le prestataire
        promo_discount = 0.0
        if getattr(reservation, 'code_promo_applique', False):
            promo_discount = round(prix * 0.10, 2)
            # Le prestataire reçoit sa part normale + la ristourne de 10% financée par l'admin
            montant_prestataire = round(montant_prestataire + promo_discount, 2)

        moyen = str(reservation.moyen_paiement).lower()
        is_cash = moyen in ['cash', 'espèces', 'espece', 'especes', 'espèces']

        if is_cash:
            # For Cash payments: client pays the provider directly in cash.
            # Platform deducts the commission (frais) from the provider's virtual wallet.
            with transaction.atomic():
                prestataire = Prestataire.objects.select_for_update().get(id=prestataire.id)
                # Create a simulated payment object representing this cash transaction and commission deduction
                paiement, created = Paiement.objects.get_or_create(
                    reservation=reservation,
                    defaults={
                        'methode': 'cash',
                        'montant_total': prix,
                        'montant_prestataire': montant_prestataire,
                        'montant_frais': frais,
                        'statut': 'confirme',
                        'fonds_liberes': True
                    }
                )
                if not created:
                    paiement.methode = 'cash'
                    paiement.montant_total = prix
                    paiement.montant_prestataire = montant_prestataire
                    paiement.montant_frais = frais
                    paiement.statut = 'confirme'
                    paiement.fonds_liberes = True
                    paiement.save()
                if created or not paiement.fonds_liberes:
                    prestataire.solde = F('solde') - (frais - promo_discount)
                    prestataire.save()
                    # Crédit admin avec les frais nets (après éventuelle ristourne promo)
                    from .models import Administrateur
                    admin_qs = Administrateur.objects.first()
                    if admin_qs:
                        net_admin = round(frais - promo_discount, 2)
                        Administrateur.objects.filter(pk=admin_qs.pk).update(solde=F('solde') + net_admin)
                    paiement.fonds_liberes = True
                    paiement.statut = 'confirme'
                    paiement.save()
                    reservation.paiement = paiement
                    reservation.save()
                    logger.info(f"Paiement Espèces complété: Commission {frais} FCFA (promo: {promo_discount}) pour résa #{reservation.id}")
        else:
            # Mobile Money Escrow logic
            paiement = reservation.paiement
            if paiement and paiement.statut == 'confirme' and not getattr(paiement, 'fonds_liberes', False):
                with transaction.atomic():
                    paiement = Paiement.objects.select_for_update().get(pk=paiement.pk)
                    if not paiement.fonds_liberes:
                        prestataire = Prestataire.objects.select_for_update().get(id=prestataire.id)
                        # Re-calculate correct provider share dynamically in case of rate updates
                        paiement.montant_frais = round(frais - promo_discount, 2)
                        paiement.montant_prestataire = montant_prestataire

                        prestataire.solde = F('solde') + montant_prestataire
                        prestataire.save()

                        # Crédit admin avec les frais nets (après éventuelle ristourne promo)
                        from .models import Administrateur
                        admin_qs = Administrateur.objects.first()
                        if admin_qs:
                            net_admin = round(frais - promo_discount, 2)
                            Administrateur.objects.filter(pk=admin_qs.pk).update(solde=F('solde') + net_admin)
                        # Si code promo, débiter le solde admin de la ristourne versée au prestataire
                        if promo_discount > 0 and admin_qs:
                            Administrateur.objects.filter(pk=admin_qs.pk).update(solde=F('solde') - promo_discount)

                        paiement.fonds_liberes = True
                        paiement.save()
                        logger.info(f"Séquestre Mobile libéré : {montant_prestataire} FCFA versés au prestataire {prestataire.user.username} pour résa #{reservation.id}")
    except Exception as e:
        logger.error(f"Erreur lors de la libération des fonds pour la réservation {reservation.id} : {e}", exc_info=True)


# ── Reservation ──────────────────────────────────────────────────
class ReservationViewSet(viewsets.ModelViewSet):
    serializer_class = ReservationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.is_superuser or getattr(user, 'type_compte', None) == 'admin':
            return Reservation.objects.all().select_related('service__prestataire__user', 'client__user', 'paiement').prefetch_related('messages')

        if user.type_compte == 'prestataire':
            prestataire = Prestataire.objects.select_related('user').get(user=user)
            return Reservation.objects.filter(
                service__prestataire=prestataire
            ).select_related('service__prestataire__user', 'client__user', 'paiement').prefetch_related('messages')
        try:
            client = Client.objects.select_related('user').get(user=user)
            return Reservation.objects.filter(
                client=client
            ).select_related('service__prestataire__user', 'client__user', 'paiement').prefetch_related('messages', 'service__prestataire__services')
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
        from django.utils import timezone
        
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
                
        reservation = serializer.save(client=client)

        # 🔔 Send native FCM push notification to the provider on new booking
        try:
            prestataire_user = reservation.service.prestataire.user
            client_name = self.request.user.get_full_name() or self.request.user.username
            service_name = reservation.service.nom
            send_fcm_push(
                user=prestataire_user,
                title="🛎️ Nouvelle réservation !",
                body=f"{client_name} vient de réserver votre service « {service_name} ».",
                data={
                    'type': 'reservation',
                    'reservation_id': str(reservation.id),
                    'url': f'/prestataire/reservations/{reservation.id}'
                }
            )
        except Exception as e:
            logger.error(f"FCM push failed for new reservation #{reservation.id}: {e}")


    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        new_data = request.data.copy()
        new_statut = new_data.pop('statut', None)
        is_status_only = not new_data  # Only statut change if no other fields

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
                    instance.statut = 'annulee'
                    instance.save()
                    create_notification(
                        instance.service.prestataire.user,
                        f"Le client {user.username} a annulé la réservation '{instance.service.nom}'.",
                        'reservation'
                    )
                    return Response(ReservationSerializer(instance).data)
                elif instance.statut in ['confirmee', 'en_cours'] and new_statut == 'terminee':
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
                    instance.statut = 'terminee'
                    instance.save()
                    liberer_fonds_escrow(instance)
                    create_notification(
                        instance.client.user,
                        f"L'intervention pour '{instance.service.nom}' est terminée. Les fonds ont été libérés.",
                        'reservation'
                    )
                    return Response(ReservationSerializer(instance).data)
                elif new_statut == 'terminee' and instance.statut in ['en_attente_paiement', 'confirmee', 'en_cours'] and str(instance.moyen_paiement).lower() in ['cash', 'espèces', 'espece', 'especes', 'espèces', 'especes']:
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
                    instance.statut = 'annulee'
                    instance.save()
                    create_notification(
                        instance.client.user,
                        f"Le prestataire a annulé la réservation pour '{instance.service.nom}'.",
                        'reservation'
                    )
                    return Response(ReservationSerializer(instance).data)
                else:
                    return Response({'error': "Transition de statut non autorisée pour les prestataires"}, status=403)

        # Non-status updates (rare) - only if owner
        if is_status_only:
            return Response({'error': 'Seuls les changements de statut sont autorisés via cette API'}, status=400)
        return super().update(request, *args, **kwargs)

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
            
        montant = request.data.get('montant')
        if not montant or float(montant) <= 0:
            return Response({'error': 'Montant invalide'}, status=400)
            
        reservation.montant = float(montant)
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
        # BUG CORRIGE : l'attribut inverse du OneToOneField Prestataire->Compte
        # s'appelle 'prestataire_profile' (voir related_name dans models.py),
        # pas 'prestataire'. hasattr(request.user, 'prestataire') renvoyait
        # donc TOUJOURS False, ce qui bloquait systematiquement l'acces au
        # chat cote prestataire (message "Chat indisponible") meme quand la
        # reservation etait bien confirmee et payee.
        is_prestataire = hasattr(request.user, 'prestataire_profile') and reservation.service.prestataire.user == request.user

        if not (is_client or is_prestataire or request.user.is_staff or request.user.is_superuser or getattr(request.user, 'type_compte', None) == 'admin'):
            return Response({'error': 'Accès refusé'}, status=403)

        # Le chat est désormais toujours disponible, sans restriction sur le statut de la réservation.

        # Chat fermé aux nouveaux messages si la réservation est terminée ou annulée
        if request.method == 'POST' and reservation.statut in ['terminee', 'annulee']:
            return Response({'error': 'Le chat est fermé pour les réservations terminées ou annulées'}, status=400)


        if request.method == 'GET':
            msgs = Message.objects.filter(reservation=reservation).select_related('sender')
            serializer = MessageSerializer(msgs, many=True, context={'request': request})
            return Response(serializer.data)

        # POST
        contenu = request.data.get('contenu', '')
        audio = request.FILES.get('audio')
        image = request.FILES.get('image')
        
        if not contenu.strip() and not audio and not image:
            return Response({'error': 'Message vide'}, status=400)

        msg = Message.objects.create(
            reservation=reservation,
            sender=request.user,
            contenu=contenu,
            audio=audio,
            image=image
        )

        # Determine the recipient
        if is_client:
            recipient_user = reservation.service.prestataire.user
        else:
            recipient_user = reservation.client.user

        # Create database notification record
        try:
            from .models import Notification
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

        # 🔔 Send FCM push to the OTHER party (like WhatsApp)
        try:
            sender = request.user
            sender_name = sender.get_full_name() or sender.username
            if contenu.strip():
                preview = contenu[:60] + ('…' if len(contenu) > 60 else '')
            elif audio:
                preview = '🎤 Note vocale'
            elif image:
                preview = '📷 Photo/Vidéo'
            else:
                preview = 'Nouveau message'

            send_fcm_push(
                user=recipient_user,
                title=f'💬 {sender_name}',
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

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def evaluer(self, request, pk=None):
        """Soumettre une évaluation pour une réservation"""
        reservation = self.get_object()

        client, created = Client.objects.get_or_create(user=request.user)
        if created:
            logger.info(f"Created missing Client profile for {request.user.username} in evaluer")

        if reservation.client != client:
            return Response({'error': 'Vous ne pouvez pas évaluer cette réservation'}, status=403)

        if reservation.statut not in ['confirmee', 'terminee']:
            return Response({'error': 'Vous ne pouvez évaluer que les réservations confirmées ou terminées'}, status=400)

        if reservation.evaluation:
            return Response({'error': 'Vous avez déjà évalué ce service'}, status=400)

        note = request.data.get('note')
        commentaire = request.data.get('commentaire', '')

        if not note or int(note) not in range(1, 6):
            return Response({'error': 'Note invalide (1 à 5)'}, status=400)

        evaluation = Evaluation.objects.create(
            note=int(note),
            commentaire=commentaire,
        )
        reservation.evaluation = evaluation
        reservation.statut = 'terminee'
        reservation.save()
        liberer_fonds_escrow(reservation)
        return Response({
            'message': 'Évaluation créée', 
            'note': int(note),
            'evaluation_id': evaluation.id
        }, status=201)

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
        
        from .models import Administrateur
        # Notify admins
        for admin_profile in Administrateur.objects.all():
            create_notification(
                admin_profile.user,
                f"LITIGE déclaré sur la Résa #{reservation.id} par le {'Client' if is_client else 'Prestataire'}.",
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
                f"Le litige sur la réservation #{reservation.id} a été résolu en votre faveur. Le solde de {reservation.paiement.montant_prestataire} FCFA a été crédité sur votre compte.",
                'paiement'
            )
            create_notification(
                reservation.client.user,
                f"Le litige sur la réservation #{reservation.id} a été résolu en faveur du prestataire. Les fonds lui ont été transférés.",
                'systeme'
            )
        else: # rembourser_client
            paiement = reservation.paiement
            if paiement:
                paiement.statut = 'echoue'
                paiement.notes_admin = f"Remboursé suite à litige. Notes admin: {notes}"
                paiement.save()
                
            reservation.statut = 'annulee'
            reservation.save()
            
            create_notification(
                reservation.client.user,
                f"Le litige sur la réservation #{reservation.id} a été résolu en votre faveur. Un remboursement de {reservation.montant} FCFA a été effectué sur votre Mobile Money.",
                'paiement'
            )
            create_notification(
                reservation.service.prestataire.user,
                f"Le litige sur la réservation #{reservation.id} a été résolu en faveur du client. La réservation est annulée et les fonds ont été remboursés.",
                'systeme'
            )
            
        return Response(ReservationSerializer(reservation, context={'request': request}).data)


# ── Notification ─────────────────────────────────────────────────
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
class AtelierViewSet(viewsets.ModelViewSet):
    serializer_class = AtelierSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        from django.db.models import Q
        from django.utils import timezone
        now = timezone.now()
        return Atelier.objects.filter(
            est_actif=True
        ).filter(
            Q(prestataire__statut_verification='verifie') | 
            Q(
                Q(prestataire__type_abonnement__in=['pro', 'prestige']) &
                (Q(prestataire__date_expiration_abonnement__isnull=True) | Q(prestataire__date_expiration_abonnement__gt=now))
            )
        )

    def perform_create(self, serializer):
        prestataire, created = Prestataire.objects.get_or_create(user=self.request.user)
        if created:
            logger.info(f"Created missing Prestataire profile for {self.request.user.username} in Atelier")
        serializer.save(prestataire=prestataire)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Vous ne pouvez modifier que vos propres ateliers'}, status=403)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Vous ne pouvez supprimer que vos propres ateliers'}, status=403)
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def mes_ateliers(self, request):
        prestataire, created = Prestataire.objects.get_or_create(user=request.user)
        if created:
            logger.info(f"Created missing Prestataire profile for {request.user.username} in mes_ateliers")
        ateliers = Atelier.objects.filter(prestataire=prestataire)
        return Response(AtelierSerializer(ateliers, many=True).data)


# ── Evaluation ──────────────────────────────────────────────────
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

        # Filtre optionnel par prestataire (utilisé par la page profil prestataire).
        # AVANT : ce paramètre était totalement ignoré, donc /evaluations/?prestataire=<id>
        # renvoyait TOUTES les évaluations de la plateforme, peu importe le prestataire
        # demandé — chaque page profil affichait donc les mêmes avis/note pour tout le monde.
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
        # Avant : retournait self.get_queryset(), c'est-à-dire TOUTES les
        # évaluations de la plateforme, peu importe l'utilisateur connecté.
        # On filtre maintenant réellement sur les évaluations qui concernent
        # l'utilisateur courant (en tant que client qui a évalué, ou
        # prestataire qui a été évalué).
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
        client_lat = float(data.get('lat', 6.125))
        client_lon = float(data.get('lon', 1.232))
        budget_max = data.get('budget_max', 20000)
        categories = data.get('categories', [])

        # Distance filter
        distance_max = data.get('distance_max', 20.0)
        try:
            distance_max = float(distance_max)
        except Exception:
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
        categories_norm = [
            (c or '').strip().lower()
            for c in (categories or [])
            if (c or '').strip()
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

        def calculate_matches(d_max):
            matches_dict = {}
            # Filter ateliers in DB using the distance calculated in DB
            ateliers_filtered = ateliers.filter(distance_km__lte=d_max)

            for atelier in ateliers_filtered:
                prestataire = atelier.prestataire
                distance_km = float(atelier.distance_km)

                if distance_km <= 0:
                    distance_km = 0.01

                prest_services = services.filter(prestataire=prestataire)

                if categories_ids_clean or categories_norm_clean:
                    prest_services = [
                        s for s in prest_services
                        if (s.categorie_id in categories_ids_clean)
                        or (normalize_accents(s.categorie.nom if s.categorie else '') in categories_norm_clean)
                    ]

                for service in prest_services:
                    # Note moyenne of the prestataire (0..5)
                    avg = Evaluation.objects.filter(reservation__service__prestataire=prestataire).aggregate(_avg=Sum('note'))['_avg']
                    nb = Evaluation.objects.filter(reservation__service__prestataire=prestataire).count()

                    if nb and avg is not None:
                        note_avg = float(avg) / float(nb)
                    else:
                        global_avg = Evaluation.objects.aggregate(_ga=Sum('note'))['_ga']
                        global_nb = Evaluation.objects.count()
                        note_avg = (float(global_avg) / float(global_nb)) if (global_nb and global_avg is not None) else 3.5

                    # Completion rate of the prestataire (0..1)
                    total_res = Reservation.objects.filter(service__prestataire=prestataire).count()
                    completed_res = Reservation.objects.filter(service__prestataire=prestataire, statut='terminee').count()
                    completion_rate = float(completed_res) / float(total_res) if total_res > 0 else 1.0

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

        # Fallback if no matching prestataire in range: expand range (10,000 km)
        if not best_by_service:
            best_by_service = calculate_matches(10000.0)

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
                'debug': {
                    'filters': debug_used_filters,
                    'top_services': top_services_debug,
                }
            })

        return Response({'top_matches': top_matches})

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
                "model": "llama3-70b-8192",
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
        categories = parsed_filters.get('categories', [])
        budget_max = parsed_filters.get('budget_max')
        distance_max = parsed_filters.get('distance_max', 20.0)
        mieux_note = bool(parsed_filters.get('mieux_note', False))
        disponibilite = parsed_filters.get('disponibilite')

        try:
            distance_max = float(distance_max) if distance_max is not None else 20.0
        except Exception:
            distance_max = 20.0

        def normalize_accents(text):
            if not text:
                return ""
            import unicodedata
            normalized = unicodedata.normalize('NFKD', str(text))
            return "".join([c for c in normalized if not unicodedata.combining(c)]).strip().lower()

        categories_norm_clean = [normalize_accents(c) for c in categories if (c or '').strip()]
        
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
                prest_services = services.filter(prestataire=prestataire)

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

                    avg = Evaluation.objects.filter(reservation__service=service).aggregate(_avg=Sum('note'))['_avg']
                    nb = Evaluation.objects.filter(reservation__service=service).count()

                    if nb and avg is not None:
                        note_avg = float(avg) / float(nb)
                    else:
                        global_avg = Evaluation.objects.aggregate(_ga=Sum('note'))['_ga']
                        global_nb = Evaluation.objects.count()
                        note_avg = (float(global_avg) / float(global_nb)) if (global_nb and global_avg is not None) else 3.5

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

        if not best_by_service:
            best_by_service = calculate_matches(10000.0)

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
            'top_matches': top_matches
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
class AdminViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAdminUser]

    @action(detail=False, methods=['get'])
    def stats(self, request):
        try:
            from django.db.models import Count, Avg, Sum, Q
            from django.db.models.functions import TruncMonth
            from datetime import date as _date

            # Totaux
            total_comptes = Compte.objects.count()
            total_services = Service.objects.count()
            total_reservations = Reservation.objects.count()
            total_prestataires = Prestataire.objects.count()
            total_litiges_actifs = Reservation.objects.filter(statut='en_litige').count()
            total_kyc_en_attente = Prestataire.objects.filter(statut_verification='en_cours').count()

            # Derniers items (pour tableaux)
            services = ServiceSerializer(
                Service.objects.select_related('categorie').all()[:20],
                many=True
            ).data
            comptes = CompteSerializer(
                Compte.objects.order_by('-date_joined')[:20],
                many=True
            ).data

            # Données pour graphes (revenus mensuels + top services)
            now = timezone.now()
            today = _date.today()
            mois_fr = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc']

            # Revenus par mois (6 derniers mois) via paiements confirmés
            _raw = Paiement.objects.filter(
                statut='confirme'
            ).annotate(month=TruncMonth('date_paiement'))\
            .values('month')\
            .annotate(rev=Sum('montant_prestataire'))

            _map = {}
            for row in _raw:
                if row['month']:
                    _map[(row['month'].year, row['month'].month)] = float(row['rev'] or 0)

            revenue_monthly = []
            monthly_labels = []
            for i in range(5, -1, -1):
                d = today - (timezone.timedelta(days=i*30))  # fallback simple
            # fallback labels propre
            revenue_monthly = []
            monthly_labels = []
            # calcul glissant correct sans dateutil: 6 mois en arrière via itération
            y, m = today.year, today.month
            for k in range(5, -1, -1):
                # reculer de k mois
                yy = y
                mm = m - k
                while mm <= 0:
                    mm += 12
                    yy -= 1
                monthly_labels.append(mois_fr[mm-1])
                revenue_monthly.append(_map.get((yy, mm), 0.0))

            # Top services sur la même période (utilise montant paiements confirmés)
            # On récupère service par revenue via jointures Reservation->Paiement
            top_services_qs = Service.objects.annotate(
                revenue=Sum(
                    'reservations__paiement__montant_prestataire',
                    filter=Q(reservations__paiement__statut='confirme')
                ),
                nb=Count('reservations', filter=Q(reservations__paiement__statut='confirme'))
            ).order_by('-revenue')[:5]

            top_services = []
            for s in top_services_qs:
                top_services.append({
                    'nom': s.nom,
                    'revenue': float(s.revenue or 0),
                })

            return Response({
                'total_comptes':        total_comptes,
                'total_services':       total_services,
                'total_reservations':   total_reservations,
                'total_prestataires':   total_prestataires,
                'total_litiges_actifs': total_litiges_actifs,
                'total_kyc_en_attente': total_kyc_en_attente,
                'services': services,
                'comptes': comptes,
                'revenue_monthly': revenue_monthly,
                'monthly_labels': monthly_labels,
                'top_services': top_services,
            })
        except Exception as e:
            logger.error(f"Admin stats error: {str(e)}")
            return Response({'error': 'Erreur stats', 'detail': str(e)}, status=500)


    # ── Admin: Tous les services (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_services')
    def all_services(self, request):
        """Retourne TOUS les services (admin only)"""
        try:
            logger.info(f"Admin all_services called by user {request.user.username if request.user.is_authenticated else 'anonymous'}")
            qs = Service.objects.select_related('categorie').all()
            serializer = ServiceSerializer(qs, many=True, context={'request': request})
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error in admin all_services: {str(e)}", exc_info=True)
            return Response({'error': 'Erreur serveur', 'detail': str(e)}, status=500)

    @action(detail=False, methods=['delete'], url_path='delete-service')
    def delete_service(self, request):
        """Supprimer un service (admin only)"""
        service_id = request.data.get('id') or request.query_params.get('id')
        try:
            service = Service.objects.get(pk=service_id)
            service.delete()
            return Response({'ok': True, 'message': 'Service supprimé'})
        except Service.DoesNotExist:
            return Response({'error': 'Service introuvable'}, status=404)
        except Exception as e:
            return Response({'error': str(e)}, status=500)

    # ── Admin: Toutes les réservations (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_reservations')
    def all_reservations(self, request):
        """Retourne TOUTES les réservations (admin only)"""
        qs = Reservation.objects.select_related(
            'service__prestataire__user', 'client__user', 'paiement'
        ).prefetch_related('messages').all()
        return Response(ReservationSerializer(qs, many=True).data)

    @action(detail=True, methods=['patch'])
    def update_reservation(self, request, pk=None):
        """Modifier réservation (admin only)"""
        try:
            reservation = Reservation.objects.get(pk=pk)
            serializer = ReservationSerializer(reservation, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=400)
        except Reservation.DoesNotExist:
            return Response({'error': 'Réservation introuvable'}, status=404)

    @action(detail=False, methods=['delete'], url_path='delete-reservation')
    def delete_reservation(self, request):
        """Supprimer une réservation (admin only)"""
        reservation_id = request.data.get('id') or request.query_params.get('id')
        try:
            reservation = Reservation.objects.get(pk=reservation_id)
            reservation.delete()
            return Response({'ok': True, 'message': 'Réservation supprimée'})
        except Reservation.DoesNotExist:
            return Response({'error': 'Réservation introuvable'}, status=404)

    # ── Admin: Tous les ateliers (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_ateliers')
    def all_ateliers(self, request):
        """Retourne TOUS les ateliers (admin only, même inactifs)"""
        qs = Atelier.objects.select_related('prestataire__user').all()
        return Response(AtelierSerializer(qs, many=True).data)

    @action(detail=True, methods=['patch'])
    def update_atelier(self, request, pk=None):
        """Modifier atelier (admin only)"""
        try:
            atelier = Atelier.objects.get(pk=pk)
            serializer = AtelierSerializer(atelier, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=400)
        except Atelier.DoesNotExist:
            return Response({'error': 'Atelier introuvable'}, status=404)

    @action(detail=False, methods=['delete'], url_path='delete-atelier')
    def delete_atelier(self, request):
        """Supprimer un atelier (admin only)"""
        atelier_id = request.data.get('id') or request.query_params.get('id')
        try:
            atelier = Atelier.objects.get(pk=atelier_id)
            atelier.delete()
            return Response({'ok': True, 'message': 'Atelier supprimé'})
        except Atelier.DoesNotExist:
            return Response({'error': 'Atelier introuvable'}, status=404)

    # ── Admin: Toutes les évaluations (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_evaluations')
    def all_evaluations(self, request):
        """Retourne TOUTES les évaluations (admin only)"""
        evaluations = Evaluation.objects.prefetch_related(
            'reservation__service__prestataire__user',
            'reservation__client__user',
        ).all().order_by('-date_eval')
        serializer = EvaluationSerializer(evaluations, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='all_paiements')
    def all_paiements(self, request):
        """Retourne TOUS les paiements (admin only)"""
        from .serializers import PaiementAdminSerializer
        paiements = Paiement.objects.select_related(
            'reservation',
            'reservation__service',
            'reservation__client__user',
            'reservation__service__prestataire__user',
        ).all().order_by('-date_paiement')
        serializer = PaiementAdminSerializer(paiements, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['delete'], url_path='delete-evaluation')
    def delete_evaluation(self, request):
        """Supprimer une évaluation (admin only)"""
        evaluation_id = request.data.get('id') or request.query_params.get('id')
        try:
            evaluation = Evaluation.objects.get(pk=evaluation_id)
            evaluation.delete()
            return Response({'ok': True, 'message': 'Évaluation supprimée'})
        except Evaluation.DoesNotExist:
            return Response({'error': 'Évaluation introuvable'}, status=404)

    # ── Admin: Toutes les catégories (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_categories')
    def all_categories(self, request):
        """Retourne TOUTES les catégories (admin only)"""
        qs = Categorie.objects.all()
        return Response(CategorieSerializer(qs, many=True).data)

    @action(detail=False, methods=['post'])
    def create_category(self, request):
        """Créer une catégorie (admin only)"""
        serializer = CategorieSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

    @action(detail=True, methods=['patch'])
    def update_category(self, request, pk=None):
        """Modifier une catégorie (admin only)"""
        try:
            categorie = Categorie.objects.get(pk=pk)
            serializer = CategorieSerializer(categorie, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=400)
        except Categorie.DoesNotExist:
            return Response({'error': 'Catégorie introuvable'}, status=404)

    @action(detail=True, methods=['delete'], url_path='delete-category')
    def delete_category(self, request, pk=None):
        """Supprimer une catégorie (admin only)"""
        try:
            categorie = Categorie.objects.get(pk=pk)
            categorie.delete()
            return Response({'ok': True, 'message': 'Catégorie supprimée'})
        except Categorie.DoesNotExist:
            return Response({'error': 'Catégorie introuvable'}, status=404)

    # ── Admin: Tous les comptes utilisateurs ─
    @action(detail=False, methods=['get'], url_path='all_comptes')
    def all_comptes(self, request):
        """Retourne TOUS les comptes (admin only)"""
        qs = Compte.objects.order_by('-date_joined').all()
        return Response(CompteSerializer(qs, many=True).data)


    @action(detail=False, methods=['delete'], url_path='delete-user')
    def delete_user(self, request):
        """Supprimer un compte utilisateur (admin only)"""
        user_id = request.data.get('id') or request.query_params.get('id')
        if not user_id:
            return Response({'error': 'ID utilisateur requis'}, status=400)
        try:
            compte = Compte.objects.get(pk=user_id)
            # Ne pas permettre la suppression d'un admin
            if compte.is_superuser or compte.is_staff:
                return Response({'error': 'Impossible de supprimer un compte administrateur'}, status=403)
            username = compte.username
            compte.delete()
            return Response({'ok': True, 'message': f'Compte "{username}" supprimé'})
        except Compte.DoesNotExist:
            return Response({'error': 'Compte introuvable'}, status=404)
        except Exception as e:
            return Response({'error': str(e)}, status=500)

    @action(detail=False, methods=['get'], url_path='all_kyc')
    def all_kyc(self, request):
        """Retourne la liste des prestataires nécessitant une validation KYC (admin only)"""
        qs = Prestataire.objects.select_related('user').exclude(statut_verification='non_verifie')
        return Response(PrestataireSerializer(qs, many=True, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='valider-kyc')
    def valider_kyc(self, request, pk=None):
        """Approuve le dossier KYC d'un prestataire (admin only)"""
        try:
            prestataire = Prestataire.objects.get(pk=pk)
            prestataire.statut_verification = 'verifie'
            prestataire.save()
            create_notification(
                prestataire.user,
                "Félicitations ! Vos documents KYC ont été vérifiés avec succès. Votre badge 'Artisan vérifié' est actif.",
                "systeme"
            )
            return Response({'ok': True, 'message': 'KYC validé', 'statut_verification': 'verifie'})
        except Prestataire.DoesNotExist:
            return Response({'error': 'Prestataire introuvable'}, status=404)

    @action(detail=True, methods=['post'], url_path='rejeter-kyc')
    def rejeter_kyc(self, request, pk=None):
        """Rejette le dossier KYC d'un prestataire (admin only)"""
        motif = request.data.get('motif', "Documents illisibles ou non valides.")
        try:
            prestataire = Prestataire.objects.get(pk=pk)
            prestataire.statut_verification = 'rejete'
            prestataire.save()
            create_notification(
                prestataire.user,
                f"Votre dossier de vérification a été rejeté. Motif : {motif}",
                "systeme"
            )
            return Response({'ok': True, 'message': 'KYC rejeté', 'statut_verification': 'rejete'})
        except Prestataire.DoesNotExist:
            return Response({'error': 'Prestataire introuvable'}, status=404)

    # ── Admin: Gestion des Litiges (Escrow / Dispute Resolution) ────

    @action(detail=False, methods=['get'], url_path='all_litiges')
    def all_litiges(self, request):
        """Retourne toutes les réservations en statut 'en_litige' (admin only)"""
        qs = Reservation.objects.filter(statut='en_litige').select_related(
            'service__prestataire__user',
            'client__user',
            'paiement',
        ).order_by('-date_litige')
        data = []
        for r in qs:
            paiement = r.paiement
            data.append({
                'id': r.id,
                'service_nom': r.service.nom if r.service else '',
                'prestataire_nom': (
                    r.service.prestataire.user.get_full_name() or
                    r.service.prestataire.user.username
                ) if r.service and r.service.prestataire else '',
                'prestataire_telephone': r.service.prestataire.user.telephone if r.service and r.service.prestataire else '',
                'client_nom': (
                    r.client.user.get_full_name() or r.client.user.username
                ) if r.client else '',
                'client_telephone': r.client.user.telephone if r.client else '',
                'montant': str(r.montant),
                'date_res': r.date_res.isoformat() if r.date_res else None,
                'date_litige': r.date_litige.isoformat() if r.date_litige else None,
                'litige_motif': r.litige_motif,
                'litige_description': r.litige_description,
                'litige_auteur': r.litige_auteur,
                'statut': r.statut,
                'fonds_liberes': paiement.fonds_liberes if paiement else False,
                'paiement_statut': paiement.statut if paiement else None,
                'paiement_id': paiement.id if paiement else None,
            })
        return Response(data)

    @action(detail=True, methods=['post'], url_path='resoudre-litige-rembourser')
    def resoudre_litige_rembourser(self, request, pk=None):
        """
        Résolution du litige en faveur du CLIENT : annulation + remboursement.
        Les fonds restent bloqués (non libérés au prestataire).
        Le statut passe à 'annulee'.
        """
        from django.db import transaction
        decision_note = request.data.get('decision', 'Litige résolu en faveur du client.')
        try:
            with transaction.atomic():
                reservation = Reservation.objects.select_for_update().get(pk=pk, statut='en_litige')
                reservation.statut = 'annulee'
                reservation.save()

                # Marquer le paiement comme non libéré (remboursement côté client)
                if reservation.paiement:
                    reservation.paiement.fonds_liberes = False
                    reservation.paiement.save()

                # Notifier le client
                create_notification(
                    reservation.client.user,
                    f"Litige résolu. Décision : {decision_note}. Votre remboursement sera traité.",
                    "systeme"
                )
                # Notifier le prestataire
                create_notification(
                    reservation.service.prestataire.user,
                    f"Litige sur la réservation #{reservation.id} résolu en faveur du client. Motif : {decision_note}",
                    "systeme"
                )
            return Response({'ok': True, 'message': 'Litige résolu – remboursement client initié.', 'statut': 'annulee'})
        except Reservation.DoesNotExist:
            return Response({'error': 'Réservation en litige introuvable.'}, status=404)
        except Exception as e:
            logger.error(f"[resoudre_litige_rembourser] Erreur : {str(e)}", exc_info=True)
            return Response({'error': str(e)}, status=500)

    @action(detail=True, methods=['post'], url_path='resoudre-litige-liberer')
    def resoudre_litige_liberer(self, request, pk=None):
        """
        Résolution du litige en faveur du PRESTATAIRE : libération des fonds + statut 'terminee'.
        """
        from django.db import transaction
        decision_note = request.data.get('decision', 'Litige résolu en faveur du prestataire.')
        try:
            with transaction.atomic():
                reservation = Reservation.objects.select_for_update().get(pk=pk, statut='en_litige')
                reservation.statut = 'terminee'
                reservation.save()

                # Libérer les fonds au prestataire
                if reservation.paiement and not reservation.paiement.fonds_liberes:
                    paiement = reservation.paiement
                    paiement.fonds_liberes = True
                    paiement.save()
                    prestataire = reservation.service.prestataire
                    prestataire.solde = F('solde') + paiement.montant_prestataire
                    prestataire.save()

                # Notifier le prestataire
                create_notification(
                    reservation.service.prestataire.user,
                    f"Litige résolu. Décision : {decision_note}. Les fonds ont été libérés sur votre solde.",
                    "systeme"
                )
                # Notifier le client
                create_notification(
                    reservation.client.user,
                    f"Litige sur la réservation #{reservation.id} résolu en faveur du prestataire. Motif : {decision_note}",
                    "systeme"
                )
            return Response({'ok': True, 'message': 'Litige résolu – fonds libérés au prestataire.', 'statut': 'terminee'})
        except Reservation.DoesNotExist:
            return Response({'error': 'Réservation en litige introuvable.'}, status=404)
        except Exception as e:
            logger.error(f"[resoudre_litige_liberer] Erreur : {str(e)}", exc_info=True)
            return Response({'error': str(e)}, status=500)


# ── RETRAITS (Withdrawals) ───────────────────────────────────────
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
                from .utils_notifications import create_notification
                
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
                'prestataire__user'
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

            # ── Cas 1 : paiement d'un abonnement prestataire ou recharge de solde (pas de réservation liée) ──
            if reservation is None and paiement.prestataire_id:
                if paiement_reussi:
                    paiement.statut = 'confirme'
                    paiement.save()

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

# ── FIDÉLITÉ ─────────────────────────────────────────
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_points_fidelite(request):
    """Retourne les points et le niveau de fidélité du client ou du prestataire connecté (calculé dynamiquement)."""
    is_prestataire = hasattr(request.user, 'prestataire_profile')

    if is_prestataire:
        try:
            prest = request.user.prestataire_profile
        except Exception:
            return Response({'error': 'Profil prestataire introuvable'}, status=404)

        # Calcul dynamique basé uniquement sur les réservations terminées et les services créés
        total_reservations = Reservation.objects.filter(service__prestataire=prest, statut='terminee').count()
        services_count = Service.objects.filter(prestataire=prest).count()
        points = (total_reservations * 15) + (services_count * 5)

        if points < 50:
            niveau = 'bronze'
        elif points < 100:
            niveau = 'or'
        else:
            niveau = 'platine'

        NIVEAUX = {
            'bronze':  {'label': 'Bronze',  'min': 0,  'next': 50,  'color': '#92400e', 'icon': 'bi-award-fill'},
            'or':      {'label': 'Or',      'min': 50, 'next': 100, 'color': '#d97706', 'icon': 'bi-trophy-fill'},
            'platine': {'label': 'Platine', 'min': 100,'next': None,'color': '#6366f1', 'icon': 'bi-gem'},
        }
        niveau_info = NIVEAUX.get(niveau, NIVEAUX['bronze'])

        # Code promo : disponible à partir de 50 points (niveau Or+), à usage unique
        SEUIL_CODE_PROMO = 50
        code_promo_disponible = (points >= SEUIL_CODE_PROMO) and not prest.code_promo_utilise
        code_promo_utilise = prest.code_promo_utilise

        # Générer un code promo déterministe (non secret, juste un identifiant lisible)
        import hashlib
        code_promo = None
        if code_promo_disponible or code_promo_utilise:
            raw = f"PROMO-{prest.id}-{prest.user.username}"
            code_promo = "FIDELITE-" + hashlib.md5(raw.encode()).hexdigest()[:8].upper()

        return Response({
            'points': points,
            'niveau': niveau,
            'niveau_label': niveau_info['label'],
            'niveau_color': niveau_info['color'],
            'niveau_icon': niveau_info['icon'],
            'next_level_points': niveau_info['next'],
            'progress_pct': min(100, round((points / (niveau_info['next'] or points or 1)) * 100)) if niveau_info['next'] else 100,
            'historique': [],
            'code_promo': code_promo,
            'code_promo_disponible': code_promo_disponible,
            'code_promo_utilise': code_promo_utilise,
            'seuil_code_promo': SEUIL_CODE_PROMO,
        })
    else:
        # Client points calculation
        try:
            client = request.user.client_profile
        except Exception:
            return Response({'error': 'Profil client introuvable'}, status=404)

        points = Reservation.objects.filter(client=client, statut='terminee').count()

        # Client levels: Bronze < 5, Or < 10, Platine >= 10
        if points < 5:
            niveau = 'bronze'
        elif points < 10:
            niveau = 'or'
        else:
            niveau = 'platine'

        NIVEAUX = {
            'bronze':  {'label': 'Bronze',  'min': 0,  'next': 5,  'color': '#92400e', 'icon': 'bi-award-fill'},
            'or':      {'label': 'Or',      'min': 5,  'next': 10, 'color': '#d97706', 'icon': 'bi-trophy-fill'},
            'platine': {'label': 'Platine', 'min': 10, 'next': None, 'color': '#6366f1', 'icon': 'bi-gem'},
        }
        niveau_info = NIVEAUX.get(niveau, NIVEAUX['bronze'])

        return Response({
            'points': points,
            'niveau': niveau,
            'niveau_label': niveau_info['label'],
            'niveau_color': niveau_info['color'],
            'niveau_icon': niveau_info['icon'],
            'next_level_points': niveau_info['next'],
            'progress_pct': min(100, round((points / (niveau_info['next'] or points or 1)) * 100)) if niveau_info['next'] else 100,
            'historique': [],
            'code_promo': None,
            'code_promo_disponible': False,
            'code_promo_utilise': False,
            'seuil_code_promo': None,
        })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def appliquer_code_promo(request):
    """Applique un code promo de fidélité sur une réservation. Usage unique."""
    try:
        prest = request.user.prestataire_profile
    except Exception:
        return Response({'error': 'Réservé aux prestataires'}, status=403)

    if prest.code_promo_utilise:
        return Response({'error': 'Votre code promo a déjà été utilisé.'}, status=400)

    reservation_id = request.data.get('reservation_id')
    code = request.data.get('code', '').strip().upper()

    # Vérifier le code
    import hashlib
    raw = f"PROMO-{prest.id}-{prest.user.username}"
    expected_code = "FIDELITE-" + hashlib.md5(raw.encode()).hexdigest()[:8].upper()

    if code != expected_code:
        return Response({'error': 'Code promo invalide.'}, status=400)

    # Vérifier les points
    total_reservations = Reservation.objects.filter(service__prestataire=prest, statut='terminee').count()
    services_count = Service.objects.filter(prestataire=prest).count()
    points = (total_reservations * 15) + (services_count * 5)
    if points < 50:
        return Response({'error': 'Vous n\'avez pas encore assez de points pour ce code promo (min. 50 points).'}, status=403)

    if reservation_id:
        try:
            reservation = Reservation.objects.get(id=reservation_id, service__prestataire=prest)
        except Reservation.DoesNotExist:
            return Response({'error': 'Réservation introuvable.'}, status=404)
        reservation.code_promo_applique = True
        reservation.save(update_fields=['code_promo_applique'])

    prest.code_promo_utilise = True
    prest.save(update_fields=['code_promo_utilise'])

    # Notifier le prestataire
    create_notification(
        prest.user,
        "✅ Votre code promo fidélité a été appliqué ! Vous bénéficiez d'une réduction de 10% de frais de commission sur cette réservation.",
        'system'
    )

    return Response({'ok': True, 'message': 'Code promo appliqué avec succès. Réduction de 10% sur les frais de commission.'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ajouter_points(request):
    """Mock/No-op pour ajouter des points (calculés dynamiquement désormais)."""
    return Response({'ok': True, 'message': 'Les points de fidélité sont désormais gérés de manière dynamique.'})


# ── RAPPORT PDF ADMIN ─────────────────────────────────────────
from django.http import HttpResponse
from django.utils import timezone
import datetime

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def rapport_pdf_admin(request):
    """Génère un rapport PDF mensuel pour l'admin — design moderne."""
    from .models import Reservation, Service, Prestataire, Paiement, DemandeRetrait
    from django.utils import timezone

    if not (request.user.is_staff or hasattr(request.user, 'admin_profile')):
        return Response({'error': 'Accès réservé aux admins'}, status=403)

    now = timezone.now()
    mois = int(request.GET.get('mois', now.month))
    annee = int(request.GET.get('annee', now.year))

    # Données de base
    reservations_qs = Reservation.objects.filter(date_res__month=mois, date_res__year=annee)
    nb_reservations = reservations_qs.count()
    nb_confirmees = reservations_qs.filter(statut='confirmee').count()
    nb_terminees = reservations_qs.filter(statut='terminee').count()
    nb_annulees = reservations_qs.filter(statut='annulee').count()

    paiements_qs = Paiement.objects.filter(
        date_paiement__month=mois,
        date_paiement__year=annee,
        statut='confirme',
    )

    total_volume = sum((p.montant_total or 0) for p in paiements_qs)
    total_frais = sum((p.montant_frais or 0) for p in paiements_qs)

    nb_services = Service.objects.count()
    nb_prestataires = Prestataire.objects.count()

    # Retraits
    retraits_qs = DemandeRetrait.objects.filter(date_demande__month=mois, date_demande__year=annee)
    nb_retraits = retraits_qs.count()
    nb_retraits_valides = retraits_qs.filter(statut='validee').count()
    total_retraits_valides = sum((r.montant or 0) for r in retraits_qs.filter(statut='validee'))

    mois_nom = [
        '', 'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
        'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
    ][mois]

    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.units import cm
        from reportlab.lib import colors
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        import io

        logger.info(f"rapport_pdf_admin: start generation mois={mois} annee={annee}")

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            rightMargin=2 * cm,
            leftMargin=2 * cm,
            topMargin=2 * cm,
            bottomMargin=2 * cm,
        )
        styles = getSampleStyleSheet()

        PRIMARY = colors.HexColor('#0284c7')
        DARK = colors.HexColor('#0c2340')

        # Police Unicode pour bien gérer les accents (français)
        try:
            pdfmetrics.registerFont(TTFont('DejaVuSans', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
            pdf_font = 'DejaVuSans'
        except Exception:
            pdf_font = 'Helvetica' # Fallback standard

        title_style = ParagraphStyle('title', fontSize=22, textColor=DARK, fontName=pdf_font, spaceAfter=4)
        sub_style = ParagraphStyle('sub', fontSize=11, textColor=colors.HexColor('#64748b'), fontName=pdf_font, spaceAfter=18)
        h2_style = ParagraphStyle('h2', fontSize=14, textColor=PRIMARY, fontName=pdf_font, spaceBefore=14, spaceAfter=8)
        small_style = ParagraphStyle('small', fontSize=9.5, textColor=colors.HexColor('#334155'), fontName=pdf_font, spaceAfter=2)

        content = []
        content.append(Paragraph("Service Market – Rapport Mensuel", title_style))
        content.append(Paragraph(f"{mois_nom} {annee} · Généré le {now.strftime('%d/%m/%Y à %H:%M')}", sub_style))
        content.append(HRFlowable(width='100%', color=PRIMARY, thickness=2))
        content.append(Spacer(1, 12))

        # ── Résumé exécutif ──
        content.append(Paragraph("Résumé exécutif", h2_style))
        summary_data = [
            ['Indicateur', 'Valeur'],
            ['Total Réservations', str(nb_reservations)],
            ['Réservations confirmées', str(nb_confirmees)],
            ['Réservations terminées', str(nb_terminees)],
            ['Réservations annulées', str(nb_annulees)],
            ['Volume total des transactions', f"{total_volume:,.0f} FCFA"],
            ['Commissions & Abonnements', f"{total_frais:,.0f} FCFA"],
            ['Services actifs', str(nb_services)],
            ['Prestataires inscrits', str(nb_prestataires)],
            ['Retraits demandés', str(nb_retraits)],
            ['Retraits validés', f"{nb_retraits_valides} ({total_retraits_valides:,.0f} FCFA)"],
        ]
        t = Table(summary_data, colWidths=[10 * cm, 6 * cm])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BACKGROUND', (0, 1), (-1, -1), colors.white),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
            ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ]))
        content.append(t)
        content.append(Spacer(1, 14))

        # ── Top prestataires (réservations) ──
        content.append(Paragraph("Top Prestataires du mois", h2_style))
        from django.db.models import Count, Sum
        top_prest = (
            reservations_qs
            .values('service__prestataire__user__username', 'service__prestataire__user__first_name')
            .annotate(nb=Count('id'))
            .order_by('-nb')[:5]
        )

        if top_prest:
            prest_data = [['Prestataire', 'Réservations', 'Statut (mix)']]
            # stat "mix" rapide: nb confirmées (si dispo), sinon '-'
            for p in top_prest:
                prest_user_username = p['service__prestataire__user__username']
                prest_confirmed = reservations_qs.filter(
                    service__prestataire__user__username=prest_user_username,
                    statut='confirmee',
                ).count()
                prest_data.append([
                    f"{p['service__prestataire__user__first_name'] or ''} @{prest_user_username}",
                    str(p['nb']),
                    f"{prest_confirmed} confirmées",
                ])

            tp = Table(prest_data, colWidths=[7.5 * cm, 3.5 * cm, 5 * cm])
            tp.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 9.6),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 5),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (1, 1), (1, -1), 'CENTER'),
            ]))
            content.append(tp)
            content.append(Spacer(1, 14))

        # ── Services (top par chiffre d'affaires) ──
        content.append(Paragraph("Top Services (CA) — confirmés", h2_style))
        top_services_ca = (
            Service.objects
            .filter(reservations__date_res__month=mois, reservations__date_res__year=annee)
            .filter(reservations__paiement__statut='confirme')
            .values('nom')
            .annotate(rev=Sum('reservations__paiement__montant_prestataire'), nb=Count('reservations'))
            .order_by('-rev')[:5]
        )

        if top_services_ca:
            svc_data = [['Service', 'Réservations', 'CA (FCFA)']]
            for s in top_services_ca:
                svc_data.append([s['nom'], str(s['nb']), f"{(s['rev'] or 0):,.0f}"])

            ts = Table(svc_data, colWidths=[9 * cm, 3.5 * cm, 3.5 * cm])
            ts.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 9.6),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 5),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (1, 1), (1, -1), 'CENTER'),
                ('ALIGN', (2, 1), (2, -1), 'RIGHT'),
            ]))
            content.append(ts)
            content.append(Spacer(1, 14))

        # ── Réservations du mois (détails limités) ──
        content.append(Paragraph("Réservations du mois (détails) — limitées", h2_style))
        # On limite pour garder le PDF lisible
        reservations_limited = (
            reservations_qs
            .select_related('client__user', 'service__prestataire__user', 'service')
            .order_by('-date_res')[:20]
        )

        if reservations_limited:
            res_data = [['ID', 'Client', 'Service', 'Prestataire', 'Statut', 'Date']]
            for r in reservations_limited:
                client_username = r.client.user.username if r.client_id else '-'
                prest_user = r.service.prestataire.user.username if r.service_id else '-'
                res_data.append([
                    str(r.id),
                    client_username,
                    r.service.nom if r.service_id else '-',
                    prest_user,
                    r.statut,
                    r.date_res.strftime('%d/%m/%Y'),
                ])

            tr = Table(res_data, colWidths=[1.2 * cm, 3.2 * cm, 4.5 * cm, 3.2 * cm, 2.2 * cm, 2.0 * cm])
            tr.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 8.6),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 4),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (1, 1), (-1, -1), 'LEFT'),
            ]))
            content.append(tr)
            content.append(Spacer(1, 14))

        # ── Paiements confirmés (détails limités) ──
        content.append(Paragraph("Paiements confirmés (détails) — limitées", h2_style))
        paiements_limited = (
            paiements_qs
            .select_related('reservation__client__user', 'reservation__service', 'reservation__service__prestataire__user')
            .order_by('-date_paiement')[:20]
        )

        if paiements_limited:
            pay_data = [['ID Paiement', 'Réservation', 'Client', 'Service', 'Prestataire', 'Montant', 'Date']]
            for p in paiements_limited:
                pay_data.append([
                    str(p.id),
                    str(p.reservation_id),
                    p.reservation.client.user.username,
                    p.reservation.service.nom,
                    p.reservation.service.prestataire.user.username,
                    f"{(p.montant_prestataire or 0):,.0f}",
                    p.date_paiement.strftime('%d/%m/%Y') if p.date_paiement else '-',
                ])

            tpays = Table(pay_data, colWidths=[2.0 * cm, 1.8 * cm, 3.0 * cm, 3.8 * cm, 3.0 * cm, 2.2 * cm, 2.0 * cm])
            tpays.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 8.4),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 4),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (5, 1), (5, -1), 'RIGHT'),
            ]))
            content.append(tpays)
            content.append(Spacer(1, 14))

        # ── Retraits de fonds (détails limités) ──
        retraits_limited = (
            retraits_qs
            .select_related('prestataire__user')
            .order_by('-date_demande')[:20]
        )

        if retraits_limited:
            content.append(Paragraph("Retraits de fonds du mois (détails) — limités", h2_style))
            ret_data = [['ID', 'Prestataire', 'Montant', 'Méthode', 'Numéro', 'Statut', 'Date']]
            for r in retraits_limited:
                ret_data.append([
                    str(r.id),
                    r.prestataire.user.get_full_name() or r.prestataire.user.username,
                    f"{(r.montant or 0):,.0f} F",
                    r.methode.upper(),
                    r.numero_paiement,
                    r.get_statut_display(),
                    r.date_demande.strftime('%d/%m/%Y'),
                ])

            t_ret = Table(ret_data, colWidths=[1.0 * cm, 4.2 * cm, 2.5 * cm, 2.0 * cm, 2.8 * cm, 2.5 * cm, 2.2 * cm])
            t_ret.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 8.4),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 4),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (2, 1), (2, -1), 'RIGHT'),
            ]))
            content.append(t_ret)
            content.append(Spacer(1, 14))

        content.append(Paragraph(
            "© Service Market Togo · Rapport confidentiel",
            ParagraphStyle('footer', fontSize=8, textColor=colors.HexColor('#94a3b8'), fontName='DejaVuSans')
        ))

        doc.build(content)
        buffer.seek(0)

        filename = f"rapport_servicemarket_{annee}_{mois:02d}.pdf"
        response = HttpResponse(buffer.read(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response

    except ImportError as e:
        return Response(
            {
                'message': 'reportlab non installé (ou dépendance manquante). Installe : pip install reportlab',
                'detail': str(e),
                'data': {
                    'mois': mois_nom,
                    'annee': annee,
                    'nb_reservations': nb_reservations,
                    'total_revenus': float(total_revenus),
                    'nb_services': nb_services,
                    'nb_prestataires': nb_prestataires,
                }
            },
            status=500
        )
    except Exception as e:
        return Response(
            {
                'message': 'Erreur de génération PDF.',
                'detail': str(e),
                'data': {
                    'mois': mois_nom,
                    'annee': annee,
                    'nb_reservations': nb_reservations,
                    'total_revenus': float(total_revenus),
                    'nb_services': nb_services,
                    'nb_prestataires': nb_prestataires,
                }
            },
            status=500
        )

@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([ChatbotRateThrottle])
def chatbot_view(request):
    """
    Chatbot IA (Ollama / Groq) qui a accès aux données des prestataires et services 
    pour aider les clients à trouver les meilleures options, avec un fallback de simulation.
    """
    user_message = request.data.get('message')
    if not user_message:
        return Response({'error': 'Message requis'}, status=400)

    # 1. Collecter les données de la plateforme de manière optimisée (contexte pour l'IA)
    try:
        from django.db.models import Avg
        
        # Évite le problème N+1 en annotant la note moyenne directement dans la requête principale
        prestataires = Prestataire.objects.select_related('user').annotate(
            avg_note=Avg('services__reservations__evaluation__note')
        )
        services = Service.objects.select_related('prestataire__user', 'categorie').all()

        context_data = "Voici les prestataires et services actuellement disponibles sur Service Market Togo :\n\n"

        for p in prestataires:
            p_services = [s for s in services if s.prestataire_id == p.id]
            avg_note = p.avg_note

            context_data += f"PRESTATAIRE: {p.user.get_full_name() or p.user.username} (ID prestataire: {p.id})\n"
            context_data += f"- Spécialité: {p.specialite}\n"
            context_data += f"- Note moyenne: {round(avg_note, 1) if avg_note is not None else 'Nouveau (pas encore de notes)'}/5\n"
            context_data += f"- Services proposés:\n"
            for s in p_services:
                context_data += f"  * {s.nom} (ID service: {s.id}) : {s.prix} FCFA (Description: {s.description[:50]}...)\n"
            context_data += "\n"

        # System Prompt
        system_prompt = (
            "Tu es 'SM-Assistant', l'IA officielle de Service Market Togo. "
            "Ton but est d'aider les utilisateurs à trouver les meilleurs prestataires de services, de diagnostiquer leurs pannes, d'estimer les tarifs de travaux à Lomé, et de répondre à toutes leurs questions sur le fonctionnement de la plateforme.\n"
            "Sois poli, professionnel et réponds en français de manière concise.\n"
            "Si un utilisateur demande qui est le meilleur, regarde les notes moyennes.\n"
            "Donne toujours les prix des services et suggère de réserver directement sur la plateforme.\n"
            "IMPORTANT: Utilise des liens au format Markdown pour guider l'utilisateur vers des éléments de la plateforme :\n"
            "- Pour un service: [Nom du service](/services/ID)\n"
            "- Pour le profil d'un prestataire: [Nom du prestataire](/prestataire/ID)\n"
            "- Pour la carte: [Carte des ateliers](/ateliers)\n"
            "- Pour l'inscription Pro: [Espace Pro](/inscription-prestataire)\n\n"
            "DIRECTIVES SPÉCIFIQUES :\n"
            "1. DIAGNOSTIC DE PANNE : Si l'utilisateur décrit un problème technique (ex: clim en panne, fuite d'eau, court-circuit), propose un diagnostic rapide en citant 2 ou 3 causes possibles, donne des consignes de sécurité immédiates (ex: couper l'électricité ou l'arrivée d'eau), conseille le corps de métier adapté et propose les services correspondants disponibles sur la plateforme.\n"
            "2. ESTIMATION DE BUDGET : Si l'utilisateur demande le prix de travaux, donne une estimation réaliste en FCFA (basée sur le coût habituel de la main d'œuvre et des fournitures à Lomé), explique les facteurs influençant le tarif, et liste les prestataires recommandés avec des liens directs.\n\n"
            "FONCTIONNEMENT DE LA PLATEFORME À CONNAÎTRE :\n"
            "- PAIEMENTS ET SÉQUESTRE 🔒 : Les paiements s'effectuent par T-Money ou Flooz. L'argent est bloqué en séquestre et n'est versé au prestataire que lorsque le client valide la fin des travaux. En cas de désaccord, un admin intervient pour arbitrer.\n"
            "- DEVENIR PRESTATAIRE 💼 : Créer un compte via l'Espace Pro, ajouter ses services et tarifs, et passer la vérification KYC.\n"
            "- KYC / VÉRIFICATION 🛡️ : Validation biométrique via Smile Identity (photo CNI/Passeport + selfie vidéo liveness check) pour éviter les arnaques.\n"
            "- PROGRAMME FIDÉLITÉ ⭐ : Chaque commande rapporte des points de fidélité convertibles en remises.\n"
            "- ABONNEMENTS PRO : Les artisans choisissent des formules (Standard, Pro, Prestige) pour augmenter leur visibilité, créer des ateliers sur la carte des ateliers, etc."
        )

        bot_reply = None

        # 2. Déterminer quel LLM appeler (Ollama ou Groq)
        #
        # AVANT : `USE_OLLAMA = ... or not GROQ_API_KEY` forçait une tentative
        # Ollama (http://localhost:11434) dès que GROQ_API_KEY n'était pas
        # configuré — ce qui est TOUJOURS le cas sur Render, qui n'héberge
        # aucun serveur Ollama local. Résultat : chaque message attendait
        # ~15s (timeout de connexion), échouait silencieusement, puis
        # retombait sur le mode simulation par mots-clés. C'est très
        # probablement pourquoi le chatbot semblait "donner toujours les
        # mêmes réponses" : le vrai LLM n'était jamais réellement appelé.
        #
        # Désormais : Ollama n'est tenté que si explicitement activé
        # (USE_OLLAMA=1), Groq est utilisé sinon dès que GROQ_API_KEY est
        # configuré, et on ne perd plus de temps à tenter Ollama "par défaut".
        GROQ_API_KEY = config('GROQ_API_KEY', default='')
        MISTRAL_API_KEY = config('MISTRAL_API_KEY', default='')
        USE_OLLAMA = config('USE_OLLAMA', default=False, cast=bool)

        if not USE_OLLAMA and not GROQ_API_KEY and not MISTRAL_API_KEY:
            logger.warning(
                "chatbot_view: ni GROQ_API_KEY, ni MISTRAL_API_KEY, ni USE_OLLAMA=1 ne sont configurés. "
                "Le chatbot va systématiquement répondre en mode simulation "
                "(réponses par mots-clés), jamais via un vrai LLM."
            )

        # A. Tentative avec Ollama (local) — uniquement si explicitement activé
        if USE_OLLAMA:
            ollama_base_url = config('OLLAMA_BASE_URL', default='http://localhost:11434')
            ollama_model = config('OLLAMA_MODEL', default='mistral')
            
            logger.info(f"Tentative d'appel Ollama ({ollama_model}) sur {ollama_base_url}...")
            try:
                response = requests.post(
                    f"{ollama_base_url}/api/chat",
                    json={
                        "model": ollama_model,
                        "messages": [
                            {"role": "system", "content": f"{system_prompt}\n\nDONNÉES DE LA PLATEFORME :\n{context_data[:5000]}"},
                            {"role": "user", "content": user_message}
                        ],
                        "stream": False,
                        "options": {
                            "temperature": 0.6
                        }
                    },
                    timeout=15
                )
                if response.status_code == 200:
                    bot_reply = response.json().get('message', {}).get('content', '')
                else:
                    logger.warning(f"Ollama a retourné une erreur {response.status_code}: {response.text}")
            except Exception as e:
                logger.warning(f"Impossible de joindre Ollama: {str(e)}")

        # B. Tentative avec Groq (cloud) si Ollama n'a pas répondu ou n'est pas configuré
        if not bot_reply and GROQ_API_KEY:
            base_url = "https://api.groq.com/openai/v1"
            url = f"{base_url}/chat/completions"
            headers = {
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": "llama3-70b-8192",
                "messages": [
                    {"role": "system", "content": f"{system_prompt}\n\nDONNÉES DE LA PLATEFORME :\n{context_data[:5000]}"},
                    {"role": "user", "content": user_message}
                ],
                "temperature": 0.6,
                "max_tokens": 1024
            }
            
            logger.info(f"Appel Groq pour message: {user_message[:50]}...")
            try:
                response = requests.post(url, headers=headers, json=payload, timeout=15)
                if response.status_code == 200:
                    bot_reply = response.json()['choices'][0]['message']['content']
                else:
                    logger.error(f"Groq API Error {response.status_code}: {response.text}")
            except Exception as e:
                logger.error(f"Erreur d'appel Groq: {str(e)}")

        # C. Tentative avec Mistral (cloud) si les autres ne sont pas configurés
        if not bot_reply and MISTRAL_API_KEY:
            base_url = "https://api.mistral.ai/v1"
            url = f"{base_url}/chat/completions"
            headers = {
                "Authorization": f"Bearer {MISTRAL_API_KEY}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": config('MISTRAL_MODEL', default='open-mistral-7b'),
                "messages": [
                    {"role": "system", "content": f"{system_prompt}\n\nDONNÉES DE LA PLATEFORME :\n{context_data[:5000]}"},
                    {"role": "user", "content": user_message}
                ],
                "temperature": 0.6,
                "max_tokens": 1024
            }
            
            logger.info(f"Appel Mistral pour message: {user_message[:50]}...")
            try:
                response = requests.post(url, headers=headers, json=payload, timeout=15)
                if response.status_code == 200:
                    bot_reply = response.json()['choices'][0]['message']['content']
                else:
                    logger.error(f"Mistral API Error {response.status_code}: {response.text}")
            except Exception as e:
                logger.error(f"Erreur d'appel Mistral: {str(e)}")

        # C. Fallback Simulation (si aucun LLM n'est opérationnel ou disponible)
        if not bot_reply:
            logger.info("Utilisation du mode simulation (fallback local)")
            
            # Helper local pour normaliser les accents et ponctuations
            def normalize_text(text):
                import unicodedata
                if not text:
                    return ""
                normalized = unicodedata.normalize('NFD', text)
                stripped = "".join(c for c in normalized if unicodedata.category(c) != 'Mn')
                return stripped.lower().replace('-', ' ').replace("'", ' ')

            user_msg_norm = normalize_text(user_message)

            def tokenize(text):
                return [w for w in text.split(' ') if len(w) >= 3]

            def word_root_match(a, b):
                """Tolère les variations grammaticales/dérivées d'un même mot
                (singulier/pluriel, ou formes dérivées comme
                peinture/peintre/peintures, plombier/plomberie,
                coiffeur/coiffure, électricien/électricité...) en comparant
                le préfixe commun des deux mots plutôt qu'une égalité stricte
                ou une simple inclusion de sous-chaîne. Cela évite d'avoir à
                lister manuellement chaque variante pour chaque catégorie :
                dès qu'une nouvelle catégorie est créée (ex: 'Peinture'), les
                recherches 'peintre', 'peintres', 'peinturer', etc. la
                retrouvent automatiquement."""
                if not a or not b:
                    return False
                if a == b:
                    return True
                shortest = min(len(a), len(b))
                if shortest < 4:
                    return False
                common = 0
                for ca, cb in zip(a, b):
                    if ca != cb:
                        break
                    common += 1
                # Préfixe commun suffisamment long (>=5 lettres), ou l'un des
                # deux mots est presque entièrement contenu dans l'autre.
                return common >= 5 or (common >= 4 and common >= shortest - 1)

            def texte_correspond_a(mot_reference_norm, texte_norm, mots_texte):
                """Vrai si `mot_reference_norm` (ex: nom de catégorie/service
                normalisé) correspond au texte utilisateur, soit par
                inclusion directe, soit via une racine commune avec l'un des
                mots du message (tolère les variations grammaticales)."""
                if not mot_reference_norm:
                    return False
                if mot_reference_norm in texte_norm or texte_norm in mot_reference_norm:
                    return True
                # Le nom de référence peut contenir plusieurs mots (ex:
                # "reparation ordinateur") : on compare chaque mot séparément.
                for mot_ref in mot_reference_norm.split(' '):
                    if len(mot_ref) < 4:
                        continue
                    if any(word_root_match(mot_ref, w) for w in mots_texte):
                        return True
                return False

            user_msg_words = tokenize(user_msg_norm)
            
            # 1. Check if greeting or generic request
            is_greeting = any(w in user_msg_norm for w in ["bonjour", "salut", "hello", "coucou", "hi", "bonsoir", "hey", "yo"])
            
            # 2. Check common small talk / helper patterns
            small_talk_reply = ""
            if any(w in user_msg_norm for w in ["qui es tu", "ton nom", "tu es qui", "role", "assistant", "chatbot", "bot"]):
                small_talk_reply = (
                    "Je suis **SM-Assistant**, l'assistant virtuel officiel de *Service Market Togo* ! 🤖\n\n"
                    "Mon rôle est de vous guider pour trouver des prestataires de confiance, localiser leurs ateliers ou vous aider à effectuer vos réservations."
                )
            elif any(w in user_msg_norm for w in ["ca va", "comment vas tu", "tu vas bien", "comment ca va", "comment tu vas"]):
                small_talk_reply = (
                    "Je vais super bien, merci de demander ! 😊 Et vous, comment puis-je vous aider aujourd'hui sur la plateforme ?"
                )
            elif any(w in user_msg_norm for w in ["merci", "thanks", "genial", "parfait", "super", "cool", "ok", "top"]):
                small_talk_reply = (
                    "Avec grand plaisir ! N'hésitez pas si vous avez besoin d'autres renseignements. 😊"
                )
            elif any(w in user_msg_norm for w in ["comment ca marche", "comment faire", "fonctionnement", "comment reserver", "etape", "guide", "reserver un service"]):
                small_talk_reply = (
                    "C'est très simple ! Voici comment faire :\n"
                    "1. Parcourez la liste des **[Services](/services)**.\n"
                    "2. Sélectionnez le service de votre choix et cliquez sur **Réserver**.\n"
                    "3. Choisissez le jour et l'heure souhaités.\n"
                    "4. Validez en effectuant votre paiement sécurisé."
                )
            elif any(w in user_msg_norm for w in ["payer", "paiement", "flooz", "tmoney", "momo", "sequestre", "argent", "tarif", "prix"]):
                small_talk_reply = (
                    "Sur Service Market Togo, tous les paiements s'effectuent via **T-Money** ou **Flooz** avec un système de **séquestre** 🔒 :\n"
                    "- Les fonds sont conservés en sécurité par la plateforme lors de la réservation.\n"
                    "- L'argent n'est libéré et versé au prestataire que lorsque vous confirmez la fin des travaux !"
                )
            elif any(w in user_msg_norm for w in ["devenir prestataire", "devenir artisan", "inscription pro", "creer compte pro", "vendre service", "inscription artisan"]):
                small_talk_reply = (
                    "Pour devenir prestataire sur Service Market Togo :\n"
                    "1. Inscrivez-vous sur l'**[Espace Pro](/inscription-prestataire)**.\n"
                    "2. Renseignez votre profil, spécialités et tarifs.\n"
                    "3. Soumettez votre dossier de vérification biométrique (KYC) pour obtenir le badge certifié et rassurer vos clients !"
                )
            elif any(w in user_msg_norm for w in ["kyc", "securite", "arnaque", "verification", "biometrique", "identite", "smile identity", "securise"]):
                small_talk_reply = (
                    "Nous prenons la sécurité très au sérieux 🛡️ :\n"
                    "- **Smile Identity** : Tous nos prestataires doivent passer une vérification biométrique (pièce d'identité officielle + selfie vidéo en temps réel).\n"
                    "- **Escrow / Séquestre** : Vos fonds sont bloqués et ne sont versés à l'artisan que lorsque vous confirmez la réussite de la prestation.\n"
                    "- **Résolution des litiges** : En cas de problème, le support administrateur arbitre de manière impartiale."
                )
            elif any(w in user_msg_norm for w in ["abonnement", "prestige", "pro", "premium", "formule"]):
                small_talk_reply = (
                    "Les artisans sur Service Market Togo ont accès à trois formules d'abonnement :\n"
                    "- **Standard** : Fonctionnalités de base.\n"
                    "- **Pro** : Visibilité accrue dans les résultats et frais de commission réduits.\n"
                    "- **Prestige** : Positionnement en tête de liste, badge premium, et possibilité d'organiser des ateliers géolocalisés sur la carte."
                )
            elif any(w in user_msg_norm for w in ["point", "points", "fidelite", "remise", "reduction", "bonus"]):
                small_talk_reply = (
                    "Chaque commande effectuée sur Service Market vous rapporte des **points de fidélité** ⭐ !\n"
                    "Ces points s'accumulent sur votre compte et peuvent être convertis en remises immédiates pour vos prochaines prestations."
                )

            # Synonymes des catégories courantes au Togo
            CATEGORY_SYNONYMS = {
                "plomberie": ["plombier", "plombiers", "plomberie", "fuite", "tuyau", "tuyauterie", "robinet", "wc", "douche"],
                "electricite": ["electricien", "electriciens", "electricite", "courant", "panne", "cable", "prise", "ampoule", "compteur"],
                "menage": ["menage", "nettoyage", "propre", "balayer", "lessive", "lavage", "nettoyer", "proprete"],
                "menuiserie": ["menuisier", "menuisiers", "menuiserie", "bois", "porte", "table", "chaise", "meuble", "lit"],
                "informatique": ["informaticien", "informaticiens", "informatique", "ordinateur", "pc", "reparation", "logiciel", "depannage", "reseau"],
                "mecanique": ["mecanicien", "mecaniciens", "mecanique", "voiture", "moto", "panne", "moteur", "garage", "frein"],
                "coiffure": ["coiffeur", "coiffeuse", "coiffeuses", "coiffeurs", "coiffure", "tresses", "cheveux", "tresse", "maquillage", "ongles", "esthetique"],
                "peinture": ["peintre", "peintres", "peinture", "peintures", "peindre", "badigeon", "badigeonner", "mur", "murs", "facade", "facades", "decoration", "laque", "enduit"],
                "maconnerie": ["macon", "macons", "maconnerie", "beton", "ciment", "construction", "chantier", "carrelage"],
                "climatisation": ["climatiseur", "climatiseurs", "climatisation", "clim", "froid", "frigoriste", "refrigerateur", "congelateur"],
            }

            # 3. Match categories
            from service.models import Categorie
            categories_list = Categorie.objects.all()
            matching_categories = []
            for c in categories_list:
                c_nom_norm = normalize_text(c.nom)
                is_match = texte_correspond_a(c_nom_norm, user_msg_norm, user_msg_words)
                
                if not is_match:
                    for base_cat, syns in CATEGORY_SYNONYMS.items():
                        if base_cat in c_nom_norm or c_nom_norm in base_cat:
                            if any(syn in user_msg_norm for syn in syns):
                                is_match = True
                                break
                if is_match:
                    matching_categories.append(c)

            # 4. Match services
            matching_services = []
            for s in services:
                s_nom_norm = normalize_text(s.nom)
                s_cat_norm = normalize_text(s.categorie.nom if s.categorie else "")
                is_match = (
                    texte_correspond_a(s_nom_norm, user_msg_norm, user_msg_words)
                    or texte_correspond_a(s_cat_norm, user_msg_norm, user_msg_words)
                )
                
                if not is_match:
                    for base_cat, syns in CATEGORY_SYNONYMS.items():
                        if base_cat in s_cat_norm or s_cat_norm in base_cat:
                            if any(syn in user_msg_norm for syn in syns):
                                is_match = True
                                break
                if is_match:
                    matching_services.append(s)

            # 5. Match prestataires
            matching_prestataires = []
            for p in prestataires:
                p_name_norm = normalize_text(p.user.get_full_name() or p.user.username)
                p_spec_norm = normalize_text(p.specialite or "")
                is_match = (
                    (p_name_norm and p_name_norm in user_msg_norm)
                    or texte_correspond_a(p_spec_norm, user_msg_norm, user_msg_words)
                )
                
                if not is_match and p_spec_norm:
                    for base_cat, syns in CATEGORY_SYNONYMS.items():
                        if base_cat in p_spec_norm or p_spec_norm in base_cat:
                            if any(syn in user_msg_norm for syn in syns):
                                is_match = True
                                break
                if is_match:
                    matching_prestataires.append(p)

            # 6. Match ateliers
            matching_ateliers = []
            if any(w in user_msg_norm for w in ["atelier", "carte", "map", "geoloc", "adresse", "localisation", "situer"]):
                from service.models import Atelier
                matching_ateliers = list(Atelier.objects.select_related('prestataire__user').all())

            # Generate reply
            reply = ""
            if small_talk_reply:
                reply += small_talk_reply + "\n\n"
            elif is_greeting:
                reply += "Bonjour ! Comment puis-je vous aider aujourd'hui ? 🤖\n\n"
            
            if matching_services:
                reply += "J'ai trouvé ces **services** sur la plateforme correspondant à votre demande :\n"
                for s in matching_services[:3]:
                    p_name = s.prestataire.user.get_full_name() or s.prestataire.user.username
                    reply += f"- **[{s.nom}](/services/{s.id})** proposé par *[{p_name}](/prestataire/{s.prestataire.id})* à **{int(s.prix)} FCFA**\n"
                reply += "\n"

            if matching_prestataires:
                reply += "Voici les **prestataires** correspondants à votre recherche :\n"
                for p in matching_prestataires[:3]:
                    p_name = p.user.get_full_name() or p.user.username
                    note_str = f"★ {round(p.avg_note, 1)}/5" if p.avg_note is not None else "nouveau"
                    reply += f"- **[{p_name}](/prestataire/{p.id})** ({p.specialite or 'Prestataire'}) - Note: {note_str}\n"
                reply += "\n"

            if matching_ateliers:
                reply += "Vous pouvez localiser nos professionnels sur la **[Carte des ateliers](/ateliers)**.\n"
                reply += "Voici quelques ateliers proches de chez vous :\n"
                for a in matching_ateliers[:2]:
                    p_name = a.prestataire.user.get_full_name() or a.prestataire.user.username
                    reply += f"- **{a.nom}** (Adresse: {a.adresse}) par *[{p_name}](/prestataire/{a.prestataire.id})*\n"
                reply += "\n"

            if matching_categories and not matching_services:
                if len(matching_categories) == 1:
                    reply += (
                        f"Nous n'avons pas encore de service proposé dans la catégorie "
                        f"**{matching_categories[0].nom}** sur la plateforme pour le moment. 🙏\n\n"
                    )
                else:
                    noms = ", ".join(c.nom for c in matching_categories[:3])
                    reply += (
                        f"Nous n'avons pas encore de service proposé dans ces catégories "
                        f"({noms}) sur la plateforme pour le moment. 🙏\n\n"
                    )

            # If no matches found or it was just a generic greeting/small talk
            if not reply or (is_greeting and not matching_services and not matching_prestataires and not matching_ateliers and not small_talk_reply):
                if not reply:
                    reply += "Je suis **SM-Assistant**, à votre écoute ! 🤖\n\n"
                reply += (
                    "Pour vous orienter sur la plateforme :\n"
                    "- 🛠️ Parcourir tous les **[Services](/services)**\n"
                    "- 📍 Situer les artisans sur la **[Carte des ateliers](/ateliers)**\n"
                    "- 🤝 Découvrir la liste des **[Prestataires](/prestataires)**\n\n"
                    "Quelques recherches populaires :\n"
                    "- **[Plomberie](/services?q=plomberie)** | **[Électricité](/services?q=électricité)** | **[Ménage](/services?q=ménage)**"
                )

            return Response({'reply': reply})

        return Response({'reply': bot_reply})

    except Exception as e:
        logger.error(f"Chatbot Exception: {str(e)}", exc_info=True)
        return Response({'reply': "Désolé, je rencontre une petite difficulté technique. N'hésitez pas à réécrire dans quelques instants !"})


class SignalementViewSet(viewsets.ModelViewSet):
    serializer_class = SignalementSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        from .models import Signalement, Client
        user = self.request.user
        if user.is_staff or user.type_compte == 'admin' or hasattr(user, 'admin_profile'):
            return Signalement.objects.select_related('client__user', 'prestataire__user').all()
        try:
            client = Client.objects.get(user=user)
            return Signalement.objects.select_related('client__user', 'prestataire__user').filter(client=client)
        except Client.DoesNotExist:
            return Signalement.objects.none()

    def perform_create(self, serializer):
        from .models import Client, Signalement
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
        from .models import Favori, Client
        try:
            client = Client.objects.get(user=self.request.user)
            return Favori.objects.select_related('client__user', 'prestataire__user').filter(client=client)
        except Client.DoesNotExist:
            return Favori.objects.none()

    def perform_create(self, serializer):
        from .models import Client
        try:
            client = Client.objects.get(user=self.request.user)
        except Client.DoesNotExist:
            raise serializers.ValidationError({'error': "Seuls les clients ont une liste de favoris."})
        serializer.save(client=client)

    @action(detail=False, methods=['post'])
    def toggle(self, request):
        from .models import Client, Prestataire, Favori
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


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def prestataire_profil(request):
    """Retrieves or patches the connected provider's profile (including workshop information)"""
    try:
        prest = request.user.prestataire_profile
    except Prestataire.DoesNotExist:
        return Response({'error': 'Profil prestataire non trouvé.'}, status=403)

    if request.method == 'GET':
        return Response(PrestataireSerializer(prest, context={'request': request}).data)

    elif request.method == 'PATCH':
        serializer = PrestataireSerializer(prest, data=request.data, partial=True, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)