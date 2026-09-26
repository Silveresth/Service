"""
Django settings for service_market project.
"""

from pathlib import Path
from decouple import config
import os
import logging

BASE_DIR = Path(__file__).resolve().parent.parent

# SECURITY WARNING: don't run with debug turned on in production!
# Par défaut à False : si la variable d'env DEBUG n'est pas définie sur le
# serveur, on ne veut JAMAIS exposer les stack traces par accident.
DEBUG = config('DEBUG', default=False, cast=bool)

# SECURITY WARNING: keep the secret key used in production secret!
# Aucun fallback "insecure" en dur ici : si SECRET_KEY n'est pas fourni
# en production, le serveur refuse de démarrer plutôt que de tourner avec
# une clé connue de tout le monde (visible dans ce code source).
if DEBUG:
    SECRET_KEY = config('SECRET_KEY', default='django-insecure-dev-only-not-for-production')
else:
    SECRET_KEY = config('SECRET_KEY')  # lève une erreur explicite si absent

# Liste blanche des domaines autorisés à appeler l'API en cross-origin.
# On n'autorise plus TOUTES les origines (CORS_ALLOW_ALL_ORIGINS) car
# combiné à CORS_ALLOW_CREDENTIALS=True, ça permettait à n'importe quel
# site web de faire des requêtes authentifiées vers cette API.
def _origine(valeur):
    """Normalise une origine saisie dans Render : ajoute https:// si le schéma
    manque (« servicemarket.onrender.com ») et retire le chemin / slash final.
    Django (CSRF) et django-cors-headers refusent de démarrer sans schéma."""
    valeur = (valeur or '').strip().rstrip('/')
    if not valeur:
        return ''
    if '://' not in valeur:
        valeur = f'https://{valeur}'
    schema, reste = valeur.split('://', 1)
    return f"{schema}://{reste.split('/', 1)[0]}"


CORS_ALLOWED_ORIGINS = [
    _origine(o) for o in config(
        'CORS_ALLOWED_ORIGINS',
        default='https://servicemarket.tg,https://www.servicemarket.tg'
    ).split(',') if _origine(o)
]
FRONTEND_URL = _origine(config('FRONTEND_URL', default='https://apk-back.onrender.com'))
if FRONTEND_URL not in CORS_ALLOWED_ORIGINS:
    CORS_ALLOWED_ORIGINS.append(FRONTEND_URL)
# Schémas des apps mobiles (Capacitor / WebView). L'ancien motif
# « https://*.onrender.com » autorisait N'IMPORTE QUEL site hébergé sur Render.
CORS_ALLOWED_ORIGIN_REGEXES = [
    r'^capacitor://localhost$',
    r'^https?://localhost(:[0-9]+)?$',
]
if DEBUG:
    CORS_ALLOWED_ORIGINS += [
        'http://localhost:3000', 
        'http://127.0.0.1:3000',
        'http://192.168.100.62:3001',
        'http://192.168.10.102:3000',
        'https://cloud-ensure-impure.ngrok-free.dev'
    ]
CORS_ALLOW_CREDENTIALS = True
# Hôtes autorisés à servir des requêtes (Host header). En prod, on liste
# explicitement les domaines au lieu d'accepter n'importe quel Host (qui
# ouvre la porte à des attaques de type "host header poisoning").
ALLOWED_HOSTS = [
    h.strip() for h in config(
        'ALLOWED_HOSTS',
        default='apk-back.onrender.com,.onrender.com,localhost,127.0.0.1,192.168.10.102'
    ).split(',') if h.strip()
]

# ─── RENDER CONFIG ────────────────────────────────────────────────────────────
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
USE_X_FORWARDED_HOST = True
USE_X_FORWARDED_PORT = True

AUTH_USER_MODEL = 'service.Compte'

INSTALLED_APPS = [
    'daphne',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    # Storage
    'cloudinary_storage',
    'cloudinary',
    # Real-time
    'channels',
    # Packages
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    # Ton app
    'service',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',   # ← EN PREMIER obligatoire
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ],
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '60/min',
        'user': '120/min',
        'login': '10/min',       # utilisé sur /auth/login/ et /auth/register/
        'chatbot': '20/min',     # utilisé sur /chatbot/ (appel API IA payant)
        'paiement': '10/min',    # initiations de paiement Mobile Money
        'appel': '10/min',       # démarrages d'appels audio internes
        'otp': '20/hour',        # envoi / saisie des codes à usage unique
    },
}

ROOT_URLCONF = 'service_market.urls'


# ─── PayGate Global ───────────────────────────────────────────────────────────
PAYGATE_TOKEN = config('PAYGATE_TOKEN', default='')
GOOGLE_CLIENT_ID = config('GOOGLE_CLIENT_ID', default='')
# Tous les Client IDs OAuth de l'application (web + Android + iOS), séparés par
# des virgules. Les jetons Google dont l'audience n'est pas dans cette liste sont rejetés.
GOOGLE_ALLOWED_CLIENT_IDS = [c.strip() for c in config(
    'GOOGLE_ALLOWED_CLIENT_IDS',
    default=','.join([
        '933749606851-jhheujg0vcb1c3ean6qn6m828n025g87.apps.googleusercontent.com',
        '933749606851-ch56d7n65sempm0v3t9oif85245b7clr.apps.googleusercontent.com',
        '1011767823412-1iqhtsgmjkn9npaatsv7013foq2l1qiv.apps.googleusercontent.com',
        '1011767823412-9bp177ucmrk0atmoqq200o592p3n0cga.apps.googleusercontent.com',
        '1011767823412-1mdeue1ge577b2hqib9jj3fcpqv8nbc4.apps.googleusercontent.com',
    ])
).split(',') if c.strip()]
if GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID not in GOOGLE_ALLOWED_CLIENT_IDS:
    GOOGLE_ALLOWED_CLIENT_IDS.append(GOOGLE_CLIENT_ID)
# Secret partagé pour vérifier l'authenticité des callbacks PayGate entrants.
# Doit être ajouté dans l'URL de callback configurée côté PayGate, ex:
# https://apk-back.onrender.com/api/paiement/callback/?secret=XXXX
PAYGATE_CALLBACK_SECRET = config('PAYGATE_CALLBACK_SECRET', default='')
PAYGATE_CALLBACK_PATH = "/api/paiement/callback/"

# ─── Appels audio internes (WebRTC) ──────────────────────────────────────────
# STUN public suffit en Wi-Fi ; sur réseau mobile (3G/4G), un serveur TURN est
# indispensable pour traverser les NAT des opérateurs. Renseignez TURN_URLS
# (ex. "turn:global.relay.metered.ca:80,turns:global.relay.metered.ca:443"),
# TURN_USERNAME et TURN_CREDENTIAL (fournisseur TURN ou serveur coturn).
WEBRTC_ICE_SERVERS = [{'urls': ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']}]
_turn_urls = [u.strip() for u in config('TURN_URLS', default='').split(',') if u.strip()]
if _turn_urls:
    WEBRTC_ICE_SERVERS.append({
        'urls': _turn_urls,
        'username': config('TURN_USERNAME', default=''),
        'credential': config('TURN_CREDENTIAL', default=''),
    })
# Alternative plus simple : compte Metered (offre gratuite) → identifiants TURN
# temporaires récupérés automatiquement (voir service.utils.serveurs_ice).
METERED_DOMAIN = config('METERED_DOMAIN', default='')      # ex. "servicemarket.metered.live"
METERED_API_KEY = config('METERED_API_KEY', default='')

# ─── SMS (Twilio principal → Semoa fallback réseau Togo) ──────────────────────
# Ces variables étaient utilisées par service/utils_notifications.py via
# getattr(settings, ...) mais n'étaient jamais déclarées ici : le cascade
# tombait donc toujours en "SMS SIMULÉ", même avec des identifiants dans .env.
TWILIO_ACCOUNT_SID = config('TWILIO_ACCOUNT_SID', default='')
TWILIO_AUTH_TOKEN = config('TWILIO_AUTH_TOKEN', default='')
TWILIO_FROM = config('TWILIO_FROM', default='')
SEMOA_API_KEY = config('SEMOA_API_KEY', default='')
SEMOA_SENDER = config('SEMOA_SENDER', default='ServiceMkt')

# ─── WhatsApp (codes de vérification / mot de passe oublié) ──────────────────
# Canal prioritaire pour les codes : WhatsApp → SMS → email (service/otp.py).
# 1) WhatsApp Cloud API (Meta, recommandé) : modèle de catégorie « Authentification »
#    approuvé dans WhatsApp Manager, avec la variable {{1}} = code et un bouton « Copier le code ».
WHATSAPP_TOKEN = config('WHATSAPP_TOKEN', default='')                     # jeton d'accès permanent (utilisateur système)
WHATSAPP_PHONE_NUMBER_ID = config('WHATSAPP_PHONE_NUMBER_ID', default='')  # identifiant du numéro expéditeur
WHATSAPP_TEMPLATE_OTP = config('WHATSAPP_TEMPLATE_OTP', default='code_verification')
WHATSAPP_TEMPLATE_LANG = config('WHATSAPP_TEMPLATE_LANG', default='fr')
WHATSAPP_API_VERSION = config('WHATSAPP_API_VERSION', default='v21.0')
# 2) ...ou Twilio WhatsApp (TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN ci-dessus) :
TWILIO_WHATSAPP_FROM = config('TWILIO_WHATSAPP_FROM', default='')         # ex. "whatsapp:+14155238886"
TWILIO_WHATSAPP_CONTENT_SID = config('TWILIO_WHATSAPP_CONTENT_SID', default='')  # modèle approuvé (variable {{1}} = code)

# Simulation des paiements (environnement de TEST uniquement). Quand elle est
# active, aucun argent réel ne circule : les retraits sont donc refusés.
SIMULATE_PAYMENTS = config('SIMULATE_PAYMENTS', default=False, cast=bool)
if SIMULATE_PAYMENTS and not DEBUG:
    logging.getLogger(__name__).warning(
        "SIMULATE_PAYMENTS actif hors DEBUG : paiements fictifs, retraits désactivés. "
        "Ne JAMAIS laisser cette option en production réelle.")

# ─── CHANNELS (WebSocket) ─────────────────────────────────────────────────────
ASGI_APPLICATION = 'service_market.asgi.application'

# BUG CORRIGE : en production (DEBUG=False), le code forcait toujours
# RedisChannelLayer, meme en l'absence de tout service Redis sur Render
# (aucune variable REDIS_URL definie, aucun add-on Redis dans render.yaml).
# Resultat : chaque connexion WebSocket tentait de joindre
# redis://127.0.0.1:6379 (inexistant sur Render) -> group_add/group_send
# echouaient -> exceptions non gerees dans le consumer -> fermeture immediate
# de la connexion -> d'ou les coupures / "interruptions hors ligne" constantes.
#
# Fix : on n'utilise Redis que si REDIS_URL est reellement configure.
# Sinon on retombe sur InMemoryChannelLayer, qui fonctionne tres bien tant
# que l'app tourne avec un seul worker (cas du plan gratuit Render, un seul
# process gunicorn/uvicorn). Si vous scalez un jour a plusieurs workers/
# dynos, il faudra provisionner un vrai Redis et definir REDIS_URL.
def _pick_healthy_redis_url():
    """
    Bascule (failover) entre plusieurs instances Redis Free de Render
    (chacune plafonnée à 50 connexions). On essaie REDIS_URL_1, REDIS_URL_2,
    REDIS_URL_3 dans l'ordre (puis REDIS_URL pour compat rétroactive) et on
    retient la première qui répond à un PING.

    IMPORTANT — ce choix n'est fait qu'UNE SEULE FOIS, au démarrage du
    processus Django, jamais à chaque connexion WebSocket individuelle.
    Les groupes de discussion ("chat_<reservation_id>") sont stockés DANS
    Redis : si le client et le prestataire d'une même conversation étaient
    basculés vers deux instances différentes en cours de route, ils ne se
    verraient plus du tout l'un l'autre — on recréerait exactement le bug
    d'origine (messages livrés à un seul côté). En choisissant une fois au
    démarrage, tous les WebSocket gérés par ce processus restent cohérents
    entre eux pendant toute sa durée de vie. Comme Render redémarre déjà
    souvent le service gratuit (spin-down d'inactivité, redéploiements),
    cette bascule se réévalue naturellement à chaque redémarrage.

    Limite connue : si l'instance choisie au démarrage se remplit APRÈS
    coup (en cours de vie du processus), on ne re-bascule pas tant que le
    processus ne redémarre pas. C'est un compromis volontaire pour éviter
    le split-brain décrit ci-dessus plutôt qu'une bascule "live" risquée.
    """
    logger = logging.getLogger(__name__)
    candidates = [
        config('REDIS_URL_1', default=''),
        config('REDIS_URL_2', default=''),
        config('REDIS_URL_3', default=''),
        config('REDIS_URL', default=''),  # compat rétroactive
    ]
    candidates = [c.strip() for c in candidates if c.strip()]

    if not candidates:
        return ''

    import redis as _redis_sync  # déjà présent comme dépendance de channels_redis
    import re

    for raw_url in candidates:
        # Nettoyage robuste au cas où l'utilisateur copie-colle toute la commande upstash / redis-cli
        match = re.search(r'(rediss?://[^\s]+)', raw_url)
        if match:
            url = match.group(1)
        else:
            url = raw_url

        # Si l'URL contient '--tls' ou 'upstash' et utilise redis://, on force rediss:// (TLS)
        if ('--tls' in raw_url or 'upstash' in url) and url.startswith('redis://'):
            url = url.replace('redis://', 'rediss://', 1)

        safe_label = url.split('@')[-1]  # masque les identifiants dans les logs
        kwargs = {'socket_connect_timeout': 3, 'socket_timeout': 3}
        if url.startswith('rediss://'):
            kwargs['ssl_cert_reqs'] = None
        try:
            client = _redis_sync.from_url(url, **kwargs)
            client.ping()
            client.close()
            logger.info(f"[Redis failover] Instance cleanée et retenue au démarrage : {safe_label}")
            return url
        except Exception as e:
            logger.warning(f"[Redis failover] Instance indisponible ({safe_label}), tentative suivante : {e}")
            continue

    logger.error("[Redis failover] Aucune des instances Redis n'est disponible, repli sur InMemoryChannelLayer")
    return ''


REDIS_URL = _pick_healthy_redis_url()

if REDIS_URL:
    _redis_host_config = {"address": REDIS_URL}
    # Render (comme Heroku) sert ses instances Redis "externes" en TLS
    # (rediss://) avec un certificat auto-signé. Sans ssl_cert_reqs=None,
    # la poignée de main TLS échoue silencieusement / traîne en longueur,
    # ce qui bloquait le worker unique pendant plusieurs minutes à chaque
    # tentative de connexion (d'où les longues coupures observées).
    # -> Si vous utilisez l'URL EXTERNE (rediss://...), c'est nécessaire.
    # -> Si vous utilisez l'URL INTERNE (redis://..., même région/workspace
    #    que ce service web), pas besoin de TLS et c'est plus rapide/fiable :
    #    c'est l'option recommandée entre deux services Render.
    if REDIS_URL.startswith('rediss://'):
        _redis_host_config['ssl_cert_reqs'] = None

    # Timeouts courts (kwargs redis-py transmis tels quels) : si Redis est
    # injoignable ou lent à répondre, on échoue en quelques secondes plutôt
    # que de laisser le worker bloqué en attente pendant plusieurs minutes.
    _redis_host_config['socket_connect_timeout'] = 5
    _redis_host_config['socket_timeout'] = 5

    # Le plan Free de Render Key Value (Redis) plafonne à 50 connexions
    # simultanées. À chaque redémarrage/redéploiement du service web (cold
    # start, spin-down d'inactivité), l'ancien processus peut laisser des
    # connexions "zombies" côté Redis quelques instants avant que celui-ci ne
    # les détecte et les libère. Accumulées au fil des redémarrages, elles
    # finissent par saturer les 50 connexions -> les nouvelles connexions
    # WebSocket sont alors refusées par Redis, ce qui reproduit exactement les
    # symptômes observés (messages livrés à un seul côté, "connexion en
    # cours" en boucle, coupures asymétriques).
    #
    # Deux garde-fous pour limiter la casse en attendant un plan payant (plus
    # de connexions) si le trafic le justifie :
    #
    # 1) max_connections : plafonne le pool ouvert par CE processus Django.
    #    Sans cela, un seul processus qui fuit peut à lui seul consommer les
    #    50 connexions disponibles. Avec un seul worker (cas du plan Free),
    #    quelques connexions suffisent largement pour tout le chat.
    _redis_host_config['max_connections'] = 10

    # 2) health_check_interval : redis-py envoie un PING périodique sur les
    #    connexions inactives du pool. Une connexion qui ne répond plus (ex.
    #    coupure réseau silencieuse côté Render) est détectée et recyclée au
    #    lieu de rester ouverte indéfiniment côté client comme une connexion
    #    "morte" qui compte quand même dans le quota des 50.
    _redis_host_config['health_check_interval'] = 30

# En raison des instabilités et des limitations strictes (timeouts/quotas) de l'instance Redis d'Upstash,
# qui bloquaient le thread ASGI unique de Render et causaient des écrans noirs/deconnexions gelées,
# on force l'utilisation de InMemoryChannelLayer.
# Comme Render tourne sur un seul worker gratuit, InMemoryChannelLayer est 100% stable et performant.
CHANNEL_LAYERS = {
    'default': {
        'BACKEND': 'channels.layers.InMemoryChannelLayer',
    },
}

# Plusieurs instances (scaling horizontal) : InMemoryChannelLayer ne partage pas
# les messages entre processus (chat, notifications et signalisation des appels).
# Activer explicitement Redis avec USE_REDIS_CHANNEL_LAYER=1 + REDIS_URL (Redis
# stable et payant recommandé ; voir plus haut les problèmes rencontrés avec Upstash).
if config('USE_REDIS_CHANNEL_LAYER', default=False, cast=bool) and REDIS_URL:
    CHANNEL_LAYERS = {
        'default': {
            'BACKEND': 'channels_redis.core.RedisChannelLayer',
            'CONFIG': {
                'hosts': [_redis_host_config],
                'capacity': 1500,
                'expiry': 30,
            },
        },
    }

# ── Suivi des erreurs (Sentry) : actif uniquement si SENTRY_DSN est défini ──
SENTRY_DSN = config('SENTRY_DSN', default='')
if SENTRY_DSN:
    try:
        import sentry_sdk
        from sentry_sdk.integrations.django import DjangoIntegration

        sentry_sdk.init(
            dsn=SENTRY_DSN,
            integrations=[DjangoIntegration()],
            traces_sample_rate=config('SENTRY_TRACES_SAMPLE_RATE', default=0.05, cast=float),
            send_default_pii=False,  # ni IP, ni cookies, ni utilisateur complet (RGPD)
            environment='development' if DEBUG else 'production',
        )
    except ImportError:
        pass

from corsheaders.defaults import default_headers

CORS_ALLOW_HEADERS = list(default_headers) + [
    'ngrok-skip-browser-warning',
]

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'service_market.wsgi.application'

DATABASE_URL = config('DATABASE_URL', default='')

# Astuce dev: si DATABASE_URL n'est pas pris en compte dans certains shells,
# on peut forcer SQLite via USE_SQLITE_FOR_DEV=1.
USE_SQLITE_FOR_DEV = config('USE_SQLITE_FOR_DEV', default='0')

if USE_SQLITE_FOR_DEV == '1':
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'sm_db.sqlite3',
        }
    }
elif DATABASE_URL:
    import dj_database_url
    DATABASES = {
        'default': dj_database_url.parse(DATABASE_URL, conn_max_age=0)
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': config('DB_NAME', default='sm_db'),
            'USER': config('DB_USER', default='postgres'),
            'PASSWORD': config('DB_PASSWORD', default=''),
            'HOST': config('DB_HOST', default='localhost'),
            'PORT': config('DB_PORT', default='5432'),
        }
    }


# Internationalization
LANGUAGE_CODE = 'fr-fr'
TIME_ZONE = 'Africa/Lome'
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
# Le stockage des fichiers statiques est géré dans le dictionnaire STORAGES en bas du fichier

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Security for production
SECURE_BROWSER_XSS_FILTER = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'
SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'
if not DEBUG:
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_SSL_REDIRECT = config('SECURE_SSL_REDIRECT', default=True, cast=bool)
    # HSTS : force HTTPS côté navigateur (1 an)
    SECURE_HSTS_SECONDS = config('SECURE_HSTS_SECONDS', default=31536000, cast=int)
    SECURE_HSTS_INCLUDE_SUBDOMAINS = False
    SECURE_HSTS_PRELOAD = False

# Password validation
# Lien de réinitialisation du mot de passe valable 1 heure (l'email l'annonce ;
# la valeur par défaut de Django était de 3 jours)
PASSWORD_RESET_TIMEOUT = 3600

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

# Configuration E-mail (SMTP réel si configuré, sinon console pour dev)
_email_host = config('EMAIL_HOST', default='')
if _email_host:
    EMAIL_BACKEND   = 'django.core.mail.backends.smtp.EmailBackend'
    EMAIL_HOST      = _email_host
    EMAIL_PORT      = config('EMAIL_PORT', default=587, cast=int)
    EMAIL_USE_TLS   = config('EMAIL_USE_TLS', default=True, cast=bool)
    EMAIL_HOST_USER = config('EMAIL_HOST_USER', default='')
    EMAIL_HOST_PASSWORD = config('EMAIL_HOST_PASSWORD', default='')
else:
    EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'

DEFAULT_FROM_EMAIL = config('DEFAULT_FROM_EMAIL', default='noreply@servicemarket.tg')
RESEND_API_KEY = config('RESEND_API_KEY', default='')

# Logging
import os as _os
_os.makedirs(BASE_DIR / 'logs', exist_ok=True)

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'file': {
            'level': 'INFO',
            'class': 'logging.FileHandler',
            'filename': BASE_DIR / 'logs/django.log',
        },
        'console': {
            'level': 'INFO',
            'class': 'logging.StreamHandler',
        },
    },
    'loggers': {
        'django': {
            'handlers': ['file', 'console'],
            'level': 'INFO',
            'propagate': True,
        },
        'service': {
            'handlers': ['file', 'console'],
            'level': 'DEBUG',
            'propagate': False,
        },
    },

}

CSRF_TRUSTED_ORIGINS = [
    FRONTEND_URL,
    'capacitor://localhost',
    'http://localhost',
]

_extra_csrf = config('CSRF_TRUSTED_ORIGINS', default='')
if _extra_csrf:
    CSRF_TRUSTED_ORIGINS += [_origine(o) for o in _extra_csrf.split(',') if _origine(o)]

from datetime import timedelta
 
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME':  timedelta(hours=12),   # était probablement 5min
    'REFRESH_TOKEN_LIFETIME': timedelta(days=30),    # 30 jours
    'ROTATE_REFRESH_TOKENS':  True,                  # nouveau refresh à chaque refresh
    'BLACKLIST_AFTER_ROTATION': True,                # invalide l'ancien refresh après rotation
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# ─── CLOUDINARY STORAGE ───────────────────────────────────────────────────────
# ─── Cloudinary ────────────────────────────────────────────────────────────────
CLOUDINARY_STORAGE = {
    'CLOUD_NAME': config('CLOUDINARY_CLOUD_NAME', default=''),
    'API_KEY':    config('CLOUDINARY_API_KEY',    default=''),
    'API_SECRET': config('CLOUDINARY_API_SECRET', default=''),
}

STORAGES = {
    "default": {
        "BACKEND": "cloudinary_storage.storage.MediaCloudinaryStorage"
        if CLOUDINARY_STORAGE['CLOUD_NAME'] and CLOUDINARY_STORAGE['API_KEY']
        else "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}

# Firebase Cloud Messaging Credentials Path for Push Notifications
FIREBASE_CREDENTIALS_PATH = config('FIREBASE_CREDENTIALS_PATH', default='')