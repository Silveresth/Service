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
    'commerce',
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
        'signalement': '30/hour',  # contenus signalés à l'administration
        'otp': '20/hour',        # envoi / saisie des codes à usage unique
    },
    # Production : JSON uniquement. L'interface « navigable » de DRF coûte cher à
    # générer (formulaires HTML, requêtes en plus) et expose la structure de l'API.
    'DEFAULT_RENDERER_CLASSES': (
        ['rest_framework.renderers.JSONRenderer', 'rest_framework.renderers.BrowsableAPIRenderer']
        if DEBUG else ['rest_framework.renderers.JSONRenderer']
    ),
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
# « Se connecter avec Apple » (iOS) : identifiants de bundle acceptés comme audience des jetons Apple
APPLE_BUNDLE_IDS = [b.strip() for b in config('APPLE_BUNDLE_IDS', default='tg.servicemarket.app').split(',') if b.strip()]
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

# ─── SMS entrants (zones mal couvertes) ───────────────────────────────────────
# Webhook Twilio « A message comes in » → https://<api>/api/sms/entrant/
# URL publique exacte déclarée chez Twilio (sert à vérifier la signature X-Twilio-Signature).
SMS_WEBHOOK_URL = config('SMS_WEBHOOK_URL', default='')

# ─── Administration Django ────────────────────────────────────────────────────
# Adresse non devinable conseillée en production (ex. « gestion-7f3k9/ ») : les robots
# qui cherchent « /admin/ » ne trouvent rien à attaquer.
ADMIN_URL = config('ADMIN_URL', default='admin/').strip('/') + '/'

# ─── Tarif des courses / livraisons (FCFA) — voir commerce/tarifs.py ─────────
TARIF_PRISE_EN_CHARGE = config('TARIF_PRISE_EN_CHARGE', default=300, cast=int)
TARIF_PAR_KM = config('TARIF_PAR_KM', default=100, cast=int)
TARIF_MINIMUM = config('TARIF_MINIMUM', default=500, cast=int)
TARIF_DISTANCE_MAX_KM = config('TARIF_DISTANCE_MAX_KM', default=40, cast=int)

# Simulation des paiements (environnement de TEST uniquement). Quand elle est
# active, aucun argent réel ne circule : les retraits sont donc refusés.
SIMULATE_PAYMENTS = config('SIMULATE_PAYMENTS', default=False, cast=bool)
if SIMULATE_PAYMENTS and not DEBUG and not config('AUTORISER_SIMULATION_HORS_DEBUG', default=False, cast=bool):
    # En simulation, une recharge « payée » créditerait un vrai portefeuille : refus de démarrer.
    # (AUTORISER_SIMULATION_HORS_DEBUG=1 uniquement pour un serveur de démonstration isolé.)
    from django.core.exceptions import ImproperlyConfigured
    raise ImproperlyConfigured("SIMULATE_PAYMENTS est interdit en production (DEBUG=False).")

# ─── CHANNELS (WebSocket) ─────────────────────────────────────────────────────
ASGI_APPLICATION = 'service_market.asgi.application'

# ─── Temps réel (Django Channels) ────────────────────────────────────────────
# Par défaut : InMemoryChannelLayer, adapté à un seul processus serveur.
# Plusieurs instances : USE_REDIS_CHANNEL_LAYER=1 et REDIS_URL (ou REDIS_URL_1..3,
# la première instance qui répond est retenue au démarrage).
USE_REDIS_CHANNEL_LAYER = config('USE_REDIS_CHANNEL_LAYER', default=False, cast=bool)


def _pick_healthy_redis_url():
    """Première instance Redis joignable parmi REDIS_URL_1..3 puis REDIS_URL.
    Le choix est fait une fois au démarrage pour que toutes les connexions
    WebSocket d'un même processus partagent la même instance."""
    logger = logging.getLogger(__name__)
    candidates = [
        config('REDIS_URL_1', default=''),
        config('REDIS_URL_2', default=''),
        config('REDIS_URL_3', default=''),
        config('REDIS_URL', default=''),
    ]
    candidates = [c.strip() for c in candidates if c.strip()]
    if not candidates:
        return ''

    import redis as _redis_sync
    import re

    for raw_url in candidates:
        # Accepte une commande redis-cli complète collée par erreur
        match = re.search(r'(rediss?://[^\s]+)', raw_url)
        url = match.group(1) if match else raw_url
        if ('--tls' in raw_url or 'upstash' in url) and url.startswith('redis://'):
            url = url.replace('redis://', 'rediss://', 1)

        safe_label = url.split('@')[-1]  # sans identifiants dans les journaux
        kwargs = {'socket_connect_timeout': 3, 'socket_timeout': 3}
        if url.startswith('rediss://'):
            kwargs['ssl_cert_reqs'] = None
        try:
            client = _redis_sync.from_url(url, **kwargs)
            client.ping()
            client.close()
            logger.info(f"[Redis] Instance retenue : {safe_label}")
            return url
        except Exception as e:
            logger.warning(f"[Redis] Instance indisponible ({safe_label}) : {e}")

    logger.error("[Redis] Aucune instance disponible, repli sur InMemoryChannelLayer")
    return ''


REDIS_URL = _pick_healthy_redis_url() if USE_REDIS_CHANNEL_LAYER else ''

CHANNEL_LAYERS = {
    'default': {
        'BACKEND': 'channels.layers.InMemoryChannelLayer',
    },
}

if REDIS_URL:
    _redis_host_config = {
        'address': REDIS_URL,
        'socket_connect_timeout': 5,
        'socket_timeout': 5,
        'max_connections': 10,          # plan gratuit Render : 50 connexions au total
        'health_check_interval': 30,    # recycle les connexions mortes
    }
    if REDIS_URL.startswith('rediss://'):
        # URL externe Render (TLS, certificat auto-signé). L'URL interne redis:// est préférable.
        _redis_host_config['ssl_cert_reqs'] = None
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
    # Supabase (et tout pooler PgBouncer en mode transaction, port 6543) ne
    # supporte pas les curseurs côté serveur de Django.
    DATABASES['default']['DISABLE_SERVER_SIDE_CURSORS'] = True
    _options_bd = DATABASES['default'].setdefault('OPTIONS', {})
    if 'supabase' in DATABASE_URL and 'sslmode' not in DATABASE_URL:
        _options_bd['sslmode'] = 'require'

    # ── Pool de connexions (psycopg 3) ──
    # Sans pool, CHAQUE requête HTTP ouvrait une nouvelle connexion TLS vers la base
    # (plusieurs allers-retours réseau + authentification : souvent 100 à 400 ms).
    # Le pool garde quelques connexions ouvertes et les partage entre les requêtes.
    # (Sous ASGI/Daphne, Django recommande un pool plutôt que CONN_MAX_AGE.)
    DB_POOL_MAX = config('DB_POOL_MAX', default=4, cast=int)
    if DB_POOL_MAX > 0:
        try:
            import psycopg_pool  # noqa: F401  (psycopg 3 + pool installés)
            _options_bd['pool'] = {
                'min_size': 1,
                'max_size': DB_POOL_MAX,
                'timeout': 10,          # attente max d'une connexion libre (s)
                'max_idle': 120,        # une connexion inactive est fermée après 2 min
                'max_lifetime': 1800,   # renouvelée toutes les 30 min
            }
            # Vérifie la connexion avant de la prêter (le pooler Supabase peut couper les
            # connexions inactives) : évite une erreur 500 après une période calme.
            DATABASES['default']['CONN_HEALTH_CHECKS'] = True
            # Le pooler Supabase en mode « transaction » (port 6543) ne gère pas les
            # requêtes préparées côté serveur.
            _options_bd['prepare_threshold'] = None
        except ImportError:
            # psycopg2 (sans pool) : réutilisation simple des connexions
            DATABASES['default']['CONN_MAX_AGE'] = 60
            DATABASES['default']['CONN_HEALTH_CHECKS'] = True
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

# Cache local au processus (tickets WebSocket, codes, contexte du chatbot, vérifications
# de domaines email…). Un seul processus Daphne sur Render : suffisant.
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
        'LOCATION': 'service-market',
        'OPTIONS': {'MAX_ENTRIES': 5000},
    }
}

# Security for production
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
# (mot de passe oublié : code à usage unique, voir service/otp.py)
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
# Adresse publique affichée sur les pages « confidentialité » et « suppression de compte »
CONTACT_EMAIL = config('CONTACT_EMAIL', default='soumdinasilvere@gmail.com')
RESEND_API_KEY = config('RESEND_API_KEY', default='')

# Logging : console uniquement en production (Render conserve la sortie standard ;
# son disque est éphémère, un fichier de journal y est perdu à chaque déploiement).
_handlers_journal = ['console']
_handlers = {'console': {'level': 'INFO', 'class': 'logging.StreamHandler'}}
if DEBUG:
    os.makedirs(BASE_DIR / 'logs', exist_ok=True)
    _handlers['file'] = {'level': 'INFO', 'class': 'logging.FileHandler', 'filename': BASE_DIR / 'logs/django.log'}
    _handlers_journal.append('file')

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': _handlers,
    'loggers': {
        'django': {'handlers': _handlers_journal, 'level': 'INFO', 'propagate': True},
        'service': {'handlers': _handlers_journal, 'level': 'DEBUG' if DEBUG else 'INFO', 'propagate': False},
        'commerce': {'handlers': _handlers_journal, 'level': 'DEBUG' if DEBUG else 'INFO', 'propagate': False},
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
    'ACCESS_TOKEN_LIFETIME':  timedelta(hours=12),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=30),
    'ROTATE_REFRESH_TOKENS':  True,                  # nouveau refresh à chaque refresh
    'BLACKLIST_AFTER_ROTATION': True,                # invalide l'ancien refresh après rotation
    'AUTH_HEADER_TYPES': ('Bearer',),
}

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
