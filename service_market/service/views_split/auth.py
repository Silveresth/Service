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
import threading
import time
logger = logging.getLogger(__name__)
from django.views.decorators.csrf import csrf_exempt
from django.shortcuts import get_object_or_404
from django.http import JsonResponse, HttpResponse
from django.utils import timezone

from ..models import Compte, Client, Prestataire, Service, Reservation, Paiement, Evaluation, Categorie, Atelier, Message, Notification, DemandeRetrait, FCMDevice, Signalement, Favori
from ..serializers import (
    CompteSerializer, CompteUpdateSerializer, RegisterClientSerializer, RegisterPrestataireSerializer,
    ServiceSerializer, ReservationSerializer, PaiementSerializer,
    EvaluationSerializer, CategorieSerializer, AtelierSerializer, PrestataireSerializer,
    MessageSerializer, NotificationSerializer, DemandeRetraitSerializer, SignalementSerializer, FavoriSerializer
)
from ..utils_notifications import create_notification, send_notification_ws, send_fcm_push
from .helpers import (
    expirer_abonnement_si_necessaire,
    liberer_fonds_escrow,
    LoginRateThrottle,
    ChatbotRateThrottle,
    OtpRateThrottle,
)

# ── Clés publiques Google / Apple, mémorisées entre les requêtes ──
# Avant : chaque connexion Google retéléchargeait les certificats de Google et chaque
# connexion Apple recréait un client de clés (donc un téléchargement) : 200 à 600 ms de plus.
URL_CERTIFICATS_GOOGLE = 'https://www.googleapis.com/oauth2/v1/certs'
EMETTEURS_GOOGLE = ('accounts.google.com', 'https://accounts.google.com')
_certificats_google = {'certs': None, 'charges_le': 0.0}
_verrou_google = threading.Lock()


def _certs_google(forcer=False):
    with _verrou_google:
        age = time.time() - _certificats_google['charges_le']
        if forcer and age < 60:
            forcer = False  # rechargés il y a moins d'une minute : inutile de recommencer
        if forcer or _certificats_google['certs'] is None or age > 3600:
            reponse = requests.get(URL_CERTIFICATS_GOOGLE, timeout=5)
            reponse.raise_for_status()
            _certificats_google.update(certs=reponse.json(), charges_le=time.time())
        return _certificats_google['certs']


def verifier_jeton_google(jeton):
    """Vérifie signature, expiration et émetteur d'un id_token Google. ValueError si invalide."""
    from google.auth import jwt as google_jwt
    try:
        infos = google_jwt.decode(jeton, certs=_certs_google(), clock_skew_in_seconds=10)
    except ValueError:
        # Google a peut-être renouvelé ses clés : un seul nouvel essai avec des clés fraîches
        infos = google_jwt.decode(jeton, certs=_certs_google(forcer=True), clock_skew_in_seconds=10)
    if infos.get('iss') not in EMETTEURS_GOOGLE:
        raise ValueError('Émetteur du jeton Google invalide.')
    return infos


_client_cles_apple = None


def _cle_apple(jeton):
    global _client_cles_apple
    import jwt
    if _client_cles_apple is None:
        _client_cles_apple = jwt.PyJWKClient('https://appleid.apple.com/auth/keys', cache_keys=True, lifespan=3600)
    return _client_cles_apple.get_signing_key_from_jwt(jeton)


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
            login_input = str(login_input).strip()
            # Nom d'utilisateur (insensible à la casse) en priorité, puis téléphone
            # uniquement s'il désigne UN SEUL compte (sinon : mauvais compte possible).
            comptes = list(Compte.objects.filter(username__iexact=login_input).values_list('username', flat=True)[:2])
            if not comptes:
                comptes = list(Compte.objects.filter(telephone=login_input).values_list('username', flat=True)[:2])
            if not comptes:
                # Même numéro écrit autrement (espaces, indicatif +228)
                from ..utils import comptes_par_telephone
                comptes = list(comptes_par_telephone(login_input).values_list('username', flat=True)[:2])
            if len(comptes) == 1:
                username = comptes[0]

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
            from ..utils import comptes_par_telephone
            if comptes_par_telephone(value).exists():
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
            idinfo = verifier_jeton_google(token)
            aud = idinfo.get('aud')
            # Liste explicite des Client IDs OAuth autorisés (web, Android, iOS).
            if aud not in settings.GOOGLE_ALLOWED_CLIENT_IDS:
                logger.error(f"Google auth error: audience client ID non autorisée: {aud}")
                return Response({'error': "Audience Google non autorisée."}, status=400)
        except ValueError as e:
            logger.warning(f"Google auth refusée : {e}")
            return Response({'error': "Token Google invalide ou expiré."}, status=400)
        except requests.RequestException as e:
            logger.error(f"Certificats Google indisponibles : {e}")
            return Response({'error': "Connexion Google momentanément indisponible. Réessayez."}, status=503)

        email = idinfo.get('email')
        if not email:
            return Response({'error': "Impossible de récupérer l'email Google."}, status=400)
        if idinfo.get('email_verified') is not True:
            return Response({'error': "Cet email Google n'est pas vérifié."}, status=400)

        return self._connexion_sociale(
            email=email, prenom=idinfo.get('given_name', ''), nom=idinfo.get('family_name', ''),
            type_compte_demande=request.data.get('type_compte', 'client'))

    @action(detail=False, methods=['post'])
    def apple(self, request):
        """Connexion / inscription « Se connecter avec Apple » (obligatoire sur l'App Store dès qu'une
        connexion Google est proposée). L'application envoie l'identity_token reçu d'Apple ; on vérifie
        sa signature avec les clés publiques d'Apple, son émetteur et son audience (bundle iOS)."""
        import jwt
        jeton = request.data.get('identity_token')
        if not jeton:
            return Response({'error': "Jeton Apple manquant."}, status=400)
        try:
            cle = _cle_apple(jeton)
            infos = jwt.decode(jeton, cle.key, algorithms=['RS256'], audience=settings.APPLE_BUNDLE_IDS,
                               issuer='https://appleid.apple.com')
        except Exception as e:
            logger.warning(f"Apple auth refusée : {type(e).__name__}")
            return Response({'error': "Jeton Apple invalide ou expiré."}, status=400)
        apple_id = infos.get('sub')
        if not apple_id:
            return Response({'error': "Jeton Apple invalide."}, status=400)
        compte = Compte.objects.filter(apple_id=apple_id).first()
        email = infos.get('email') if str(infos.get('email_verified')).lower() == 'true' else None
        if not compte and not email:
            return Response({'error': "Apple n'a pas transmis d'email : autorisez le partage de l'email "
                                      "(même masqué) puis réessayez."}, status=400)
        # Le nom n'est donné par Apple qu'à la toute première connexion (transmis par l'application)
        return self._connexion_sociale(
            email=email, prenom=str(request.data.get('prenom') or '')[:150], nom=str(request.data.get('nom') or '')[:150],
            type_compte_demande=request.data.get('type_compte', 'client'), apple_id=apple_id, compte=compte)

    def _connexion_sociale(self, email, prenom, nom, type_compte_demande, apple_id=None, compte=None):
        """Connecte le compte retrouvé (Apple : identifiant stable ; sinon email vérifié) ou en crée un."""
        if compte is None:
            compte = Compte.objects.filter(email=email).first()
        if compte and not compte.is_active:
            return Response({'error': "Ce compte est désactivé."}, status=403)
        if compte and apple_id and not compte.apple_id:
            compte.apple_id = apple_id
            compte.save(update_fields=['apple_id'])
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
                apple_id=apple_id,
                first_name=prenom,
                last_name=nom,
                type_compte='prestataire' if type_compte_demande == 'prestataire' else 'client',
                telephone='',
                adresse='',
            )
            compte.set_unusable_password()  # pas de mot de passe, connexion Google / Apple uniquement
            compte.save()  # le profil client / prestataire est créé par le signal post_save

        refresh = RefreshToken.for_user(compte)
        return Response({
            'access':  str(refresh.access_token),
            'refresh': str(refresh),
            'user':    CompteSerializer(compte).data,
            'is_new':  is_new_account,
        })

    @staticmethod
    def _compte_par_identifiant(identifiant):
        """Email, nom d'utilisateur ou téléphone → compte actif (None si ambigu ou inconnu)."""
        identifiant = str(identifiant or '').strip()
        if not identifiant or len(identifiant) > 254:
            return None
        base = Compte.objects.filter(is_active=True)
        for filtre in ({'email__iexact': identifiant}, {'username__iexact': identifiant}, {'telephone': identifiant}):
            comptes = list(base.filter(**filtre)[:2])
            if len(comptes) == 1:
                return comptes[0]
            if len(comptes) > 1:
                return None
        return None

    # ── Connexion par empreinte digitale (clé dédiée, stockée dans le coffre du téléphone) ──
    # L'empreinte ne quitte jamais l'appareil : le téléphone vérifie l'utilisateur, puis
    # présente une clé de connexion propre à cet appareil. La clé est à usage unique
    # (remplacée à chaque connexion), révocable, et invalidée par une réinitialisation
    # du mot de passe.
    DUREE_CLE_BIOMETRIE_JOURS = 90

    @staticmethod
    def _nouvelle_cle_biometrie(user):
        from datetime import timedelta
        cle = RefreshToken.for_user(user)
        cle.set_exp(lifetime=timedelta(days=AuthViewSet.DUREE_CLE_BIOMETRIE_JOURS))
        cle['usage'] = 'biometrie'
        return str(cle)

    @staticmethod
    def _revoquer(cle):
        try:
            RefreshToken(cle).blacklist()
        except Exception:
            pass

    @action(detail=False, methods=['post'], url_path='biometrie/activer',
            permission_classes=[permissions.IsAuthenticated])
    def biometrie_activer(self, request):
        ancienne = request.data.get('ancienne_cle')
        if ancienne:
            self._revoquer(str(ancienne))
        return Response({'cle': self._nouvelle_cle_biometrie(request.user)})

    @action(detail=False, methods=['post'], url_path='biometrie/connexion')
    def biometrie_connexion(self, request):
        from rest_framework_simplejwt.exceptions import TokenError
        cle = str(request.data.get('cle') or '')
        erreur = Response({'error': "Connexion par empreinte expirée. Connectez-vous avec votre mot de passe puis "
                                    "réactivez-la dans votre profil.", 'reactiver': True}, status=401)
        try:
            jeton = RefreshToken(cle)  # vérifie signature, expiration et liste noire
        except TokenError:
            return erreur
        if jeton.get('usage') != 'biometrie':
            return erreur
        user = Compte.objects.filter(pk=jeton.get('user_id'), is_active=True).first()
        if not user:
            return erreur
        jeton.blacklist()  # usage unique : une nouvelle clé est remise à chaque connexion
        session = RefreshToken.for_user(user)
        return Response({
            'access': str(session.access_token),
            'refresh': str(session),
            'user': CompteSerializer(user).data,
            'cle': self._nouvelle_cle_biometrie(user),
        })

    @action(detail=False, methods=['post'], url_path='biometrie/desactiver')
    def biometrie_desactiver(self, request):
        cle = request.data.get('cle')
        if cle:
            self._revoquer(str(cle))
        return Response({'ok': True})

    @action(detail=False, methods=['post'], url_path='reset-code')
    def reset_code(self, request):
        """Mot de passe oublié (application) : envoie un code à 6 chiffres par
        WhatsApp / SMS (numéro vérifié) ou par email. Réponse identique que le
        compte existe ou non (pas d'énumération des comptes)."""
        from ..otp import envoyer_code, ErreurCode
        user = self._compte_par_identifiant(request.data.get('identifiant'))
        if user:
            try:
                envoyer_code(user, 'reset')
            except ErreurCode as e:
                if e.status == 429:
                    return Response({'error': str(e)}, status=429)
                logger.warning(f"[ResetCode] Code non envoyé (utilisateur {user.pk}) : {e}")
        return Response({'success': "Si un compte correspond, un code vous a été envoyé par WhatsApp, SMS ou email."})

    @action(detail=False, methods=['post'], url_path='reset-code/confirmer')
    def reset_code_confirmer(self, request):
        from ..otp import verifier_code, ErreurCode
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError
        password = str(request.data.get('password') or '')
        user = self._compte_par_identifiant(request.data.get('identifiant'))
        if not user:
            # Même réponse qu'un code expiré : ne révèle pas si le compte existe
            return Response({'error': 'Code expiré ou inexistant. Demandez un nouveau code.'}, status=400)
        if not (8 <= len(password) <= 128):
            return Response({'error': 'Le mot de passe doit contenir entre 8 et 128 caractères.'}, status=400)
        try:
            validate_password(password, user=user)
        except DjangoValidationError as e:
            return Response({'error': ' '.join(e.messages)}, status=400)
        try:
            verifier_code(user, 'reset', request.data.get('code'))
        except ErreurCode as e:
            return Response({'error': str(e)}, status=e.status)
        user.set_password(password)
        user.save(update_fields=['password'])
        from ..comptes import revoquer_sessions
        revoquer_sessions(user)
        return Response({'success': 'Mot de passe modifié. Vous pouvez vous connecter.'})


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

    def get_queryset(self):
        # Un utilisateur n'« existe » que pour lui-même : demander le compte d'un autre
        # répond 404, sans révéler si ce numéro de compte existe.
        user = self.request.user
        if user.is_authenticated and user.is_staff:
            return Compte.objects.order_by('-date_joined')
        return Compte.objects.filter(pk=getattr(user, 'pk', None))

    def get_permissions(self):
        # Liste complète des comptes réservée aux administrateurs ;
        # /comptes/me/ reste accessible à chaque utilisateur pour son propre profil.
        if self.action == 'list':
            return [permissions.IsAdminUser()]
        return [permissions.IsAuthenticated()]

    # get_queryset limite déjà chaque utilisateur à son propre compte : les contrôles
    # d'appartenance qui relisaient le compte avant chaque lecture / modification
    # (deux lectures identiques par requête) étaient redondants.

    def create(self, request, *args, **kwargs):
        # SÉCURITÉ : l'inscription passe par /auth/register/ (champs contrôlés). Ce point
        # d'entrée générique permettait de créer un compte avec n'importe quel champ.
        return Response({'error': "Utilisez /auth/register/ pour créer un compte."}, status=405)

    def destroy(self, request, *args, **kwargs):
        # Une suppression brute effacerait en cascade réservations et paiements (traces financières
        # à conserver) : on passe toujours par l'anonymisation de supprimer-mon-compte.
        return Response({'error': "Utilisez /comptes/supprimer-mon-compte/ (confirmation par code)."}, status=405)

    @action(detail=False, methods=['post'], url_path='supprimer-mon-compte',
            permission_classes=[permissions.IsAuthenticated], throttle_classes=[OtpRateThrottle])
    def supprimer_mon_compte(self, request):
        """Suppression définitive du compte (exigence Google Play / App Store), confirmée par code.
        Les données personnelles et documents sont effacés ; les réservations et paiements sont
        conservés, rattachés à un compte anonyme (obligations comptables et litiges)."""
        from ..comptes import refus_suppression, anonymiser_compte
        from ..otp import verifier_code, ErreurCode
        refus = refus_suppression(request.user)
        if refus:
            return Response({'error': refus}, status=400)
        try:
            verifier_code(request.user, 'suppression', request.data.get('code'))
        except ErreurCode as e:
            return Response({'error': str(e), 'code_requis': True}, status=e.status)
        anonymiser_compte(request.user)
        return Response({'ok': True, 'message': 'Votre compte a été supprimé.'})

    @action(detail=False, methods=['post'], url_path='supprimer-mon-compte-direct',
            permission_classes=[permissions.IsAuthenticated], throttle_classes=[OtpRateThrottle])
    def supprimer_mon_compte_direct(self, request):
        """Suppression directe du compte sans code de confirmation."""
        from ..comptes import refus_suppression, anonymiser_compte
        refus = refus_suppression(request.user)
        if refus:
            return Response({'error': refus}, status=400)
        anonymiser_compte(request.user)
        return Response({'ok': True, 'message': 'Votre compte a été supprimé.'})

    @action(detail=False, methods=['get'], url_path='ticket-ws', permission_classes=[permissions.IsAuthenticated])
    def ticket_ws(self, request):
        """Ticket d'ouverture d'une connexion temps réel (WebSocket) : 60 s, usage unique ;
        ?reservation=<id> : ticket d'appel lié à cette réservation (participants uniquement)."""
        from ..tickets_ws import nouveau_ticket
        rid = request.query_params.get('reservation')
        if rid is not None:
            if not str(rid).isdigit() or not Reservation.objects.filter(
                    Q(client__user=request.user) | Q(service__prestataire__user=request.user), pk=int(rid)).exists():
                return Response({'error': 'Réservation introuvable.'}, status=404)
            return Response({'ticket': nouveau_ticket(request.user, int(rid))})
        return Response({'ticket': nouveau_ticket(request.user)})

    @action(detail=False, methods=['post'], url_path='envoyer-code',
            permission_classes=[permissions.IsAuthenticated], throttle_classes=[OtpRateThrottle])
    def envoyer_code(self, request):
        """Envoie un code à usage unique : objet = 'telephone' (vérification du
        numéro, par SMS) ou 'retrait' (confirmation d'un retrait, SMS sinon email)."""
        from ..otp import envoyer_code, ErreurCode
        objet = request.data.get('objet')
        if objet not in ('telephone', 'retrait', 'suppression'):
            return Response({'error': "Objet invalide."}, status=400)
        if objet == 'retrait' and request.user.type_compte != 'prestataire':
            return Response({'error': "Seuls les prestataires peuvent effectuer un retrait."}, status=403)
        if objet == 'telephone' and request.user.telephone_verifie:
            return Response({'error': "Votre numéro est déjà vérifié."}, status=400)
        try:
            return Response(envoyer_code(request.user, objet))
        except ErreurCode as e:
            return Response({'error': str(e)}, status=e.status)

    @action(detail=False, methods=['post'], url_path='verifier-telephone',
            permission_classes=[permissions.IsAuthenticated], throttle_classes=[OtpRateThrottle])
    def verifier_telephone(self, request):
        from ..otp import verifier_code, ErreurCode
        try:
            verifier_code(request.user, 'telephone', request.data.get('code'))
        except ErreurCode as e:
            return Response({'error': str(e)}, status=e.status)
        Compte.objects.filter(pk=request.user.pk).update(telephone_verifie=True)
        return Response({'ok': True, 'telephone_verifie': True})

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated], url_path='kyc-defi')
    def kyc_defi(self, request):
        """Geste à faire sur le selfie de vérification (tiré au hasard, valable 15 minutes)."""
        from ..kyc import nouveau_defi
        return Response({'defi': nouveau_defi(request.user), 'validite_minutes': 15})

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def souscrire_abonnement_client(self, request):
        """Ancienne Formule Plus : supprimée, l'application est gratuite et sans limite pour les clients."""
        return Response({'error': "La Formule Plus n'existe plus : réserver, commander et demander une course "
                                  "sont gratuits et sans limite. Mettez l'application à jour."}, status=410)


# ── Categorie ────────────────────────────────────────────────────
