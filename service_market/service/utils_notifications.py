"""Notifications : base de données, temps réel (WebSocket), push (FCM), email et SMS.

Seul l'enregistrement en base et l'envoi WebSocket se font pendant la requête ; push,
email et SMS partent en arrière-plan (service/taches.py) pour ne jamais ralentir l'API.
"""
import json
import logging
import os
import threading

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.conf import settings
from django.utils import timezone

from .models import Notification

logger = logging.getLogger(__name__)


# ── Temps réel ──────────────────────────────────────────────────────────────
def send_notification_ws(user_id, message, notif_type='systeme', level='info'):
    channel_layer = get_channel_layer()
    if not channel_layer:
        return
    try:
        async_to_sync(channel_layer.group_send)(
            f"user_{user_id}",
            {
                'type': 'notification',
                'message': message,
                'notif_type': notif_type,
                'level': level,
                'created_at': timezone.now().isoformat(),
            }
        )
    except Exception as e:
        logger.error(f"Notification WS failed for user {user_id}: {e}")


# ── SMS ─────────────────────────────────────────────────────────────────────
def _normalize_phone(telephone):
    """Normalise un numéro togolais vers le format E.164 (+228XXXXXXXX)."""
    t = telephone.strip().replace(' ', '').replace('-', '')
    if not t.startswith('+'):
        t = f"+228{t.lstrip('0')}"
    return t


def _texte_sms(message):
    return message[:157] + '…' if len(message) > 160 else message


def _send_sms_twilio(telephone, message):
    """Envoie un SMS via Twilio. Retourne True si réussi."""
    sid = getattr(settings, 'TWILIO_ACCOUNT_SID', '')
    token = getattr(settings, 'TWILIO_AUTH_TOKEN', '')
    from_number = getattr(settings, 'TWILIO_FROM', '')
    if not (sid and token and from_number):
        return False
    try:
        from twilio.rest import Client as TwilioClient
        to_number = _normalize_phone(telephone)
        TwilioClient(sid, token).messages.create(body=_texte_sms(message), from_=from_number, to=to_number)
        logger.info("[SMS Twilio] Envoyé")
        return True
    except ImportError:
        logger.warning("twilio non installé (pip install twilio).")
        return False
    except Exception as e:
        logger.error(f"[SMS Twilio] Échec : {e}")
        return False


def _send_sms_semoa(telephone, message):
    """Envoie un SMS via l'API Semoa (réseau local Togo). Retourne True si réussi."""
    api_key = getattr(settings, 'SEMOA_API_KEY', '')
    if not api_key:
        return False
    try:
        import requests
        resp = requests.post(
            "https://api.semoa.tg/v1/sms/send",
            json={"to": _normalize_phone(telephone), "message": _texte_sms(message),
                  "sender": getattr(settings, 'SEMOA_SENDER', 'ServiceMkt')},
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=10
        )
        resp.raise_for_status()
        logger.info("[SMS Semoa] Envoyé")
        return True
    except Exception as e:
        logger.error(f"[SMS Semoa] Échec : {e}")
        return False


def envoyer_sms(telephone, message):
    """Twilio (principal) puis Semoa (réseau Togo). Retourne True si un SMS est parti."""
    return bool(telephone) and (_send_sms_twilio(telephone, message) or _send_sms_semoa(telephone, message))


# ── Notification complète ───────────────────────────────────────────────────
def _canaux_externes(user, message, notif_type, titre, donnees):
    """Push, puis email et SMS (selon NOTIFS_EMAIL / NOTIFS_SMS), en arrière-plan."""
    try:
        send_fcm_push(user=user, title=titre or "ServiceMarket", body=message,
                      data={'type': notif_type, **(donnees or {})})
    except Exception as e:
        logger.error(f"FCM push notification failed: {e}")

    if getattr(settings, 'NOTIFS_EMAIL', True) and user.email:
        try:
            from django.core.mail import send_mail
            send_mail(
                f"ServiceMarket - [{notif_type.upper()}] Nouvelle notification",
                (f"Bonjour {user.first_name or user.username},\n\n"
                 f"Vous avez reçu une nouvelle notification sur Service Market :\n{message}\n\n"
                 f"Pour répondre ou en savoir plus, connectez-vous à la plateforme.\n\n"
                 f"L'équipe Service Market"),
                settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=True)
        except Exception as e:
            logger.error(f"Email de notification non envoyé (utilisateur {user.pk}) : {e}")

    if getattr(settings, 'NOTIFS_SMS', True) and getattr(user, 'telephone', None):
        if not envoyer_sms(user.telephone, message):
            # Pas de numéro ni de contenu dans les journaux (données personnelles)
            logger.info(f"[SMS] Aucun fournisseur SMS configuré (utilisateur {user.id}).")


def create_notification(user, message, notif_type='systeme', titre=None, donnees=None):
    """Enregistre la notification, la pousse en temps réel, puis lance push / email / SMS
    en arrière-plan. `donnees` : informations jointes au push (ex. lien vers l'écran)."""
    notif = Notification.objects.create(user=user, type=notif_type, message=message)
    send_notification_ws(user.id, message, notif_type)
    from .taches import lancer
    lancer(_canaux_externes, user, message, notif_type, titre, donnees)
    return notif


def notifier_admins(message, notif_type='systeme'):
    """Prévient tous les administrateurs actifs : une requête de lecture et UNE insertion
    groupée (au lieu d'une requête par administrateur et de chargements paresseux)."""
    from .models import Compte
    from .taches import lancer
    admins = list(Compte.objects.filter(is_staff=True, is_active=True))
    if not admins:
        return
    Notification.objects.bulk_create([Notification(user=a, type=notif_type, message=message) for a in admins])
    for admin in admins:
        send_notification_ws(admin.id, message, notif_type)
        lancer(_canaux_externes, admin, message, notif_type, None, None)


# ── Push (Firebase Cloud Messaging) ─────────────────────────────────────────
_firebase_verrou = threading.Lock()
_firebase_etat = {'pret': False, 'raison': None, 'projet': None}


def _initialiser_firebase():
    """Initialise Firebase UNE seule fois par processus (avant : les identifiants étaient
    relus et décodés à chaque notification). Retourne le module messaging ou None."""
    try:
        import firebase_admin
        from firebase_admin import credentials, messaging
    except ImportError:
        _firebase_etat['raison'] = "firebase-admin n'est pas installé sur le serveur."
        return None
    if _firebase_etat['pret']:
        return messaging
    with _firebase_verrou:
        if _firebase_etat['pret']:
            return messaging
        cred = None
        cred_json = os.environ.get('FIREBASE_CREDENTIALS_JSON')
        cred_path = (getattr(settings, 'FIREBASE_CREDENTIALS_PATH', '') or '').strip()
        try:
            if cred_json:
                cred = credentials.Certificate(json.loads(cred_json))
            elif cred_path.startswith('{'):
                cred = credentials.Certificate(json.loads(cred_path))
            elif cred_path and os.path.exists(cred_path):
                cred = credentials.Certificate(cred_path)
        except Exception as e:
            logger.error(f"[FCM] Identifiants Firebase illisibles : {e}")
        if not cred:
            logger.warning("[FCM] Identifiants Firebase absents : configurez FIREBASE_CREDENTIALS_JSON "
                           "(contenu du compte de service) pour activer les notifications push.")
            _firebase_etat['raison'] = "FIREBASE_CREDENTIALS_JSON absent ou invalide sur le serveur."
            return None
        if not firebase_admin._apps:
            firebase_admin.initialize_app(cred)
        _firebase_etat.update(pret=True, raison=None, projet=getattr(cred, 'project_id', None))
        return messaging


def send_fcm_push(user, title, body, data=None, appel=False):
    """Envoie une notification push FCM à tous les appareils enregistrés de l'utilisateur.

    Retourne un bilan {'envoyes', 'erreurs', 'appareils', 'raison', 'projet'}
    utilisé par le diagnostic /fcm/test/."""
    bilan = {'envoyes': 0, 'erreurs': [], 'appareils': 0, 'raison': None, 'projet': None}
    try:
        messaging = _initialiser_firebase()
        if messaging is None:
            bilan['raison'] = _firebase_etat['raison']
            return bilan
        bilan['projet'] = _firebase_etat['projet']

        from .models import FCMDevice
        tokens = list(FCMDevice.objects.filter(user=user).values_list('token', flat=True))
        bilan['appareils'] = len(tokens)
        if not tokens:
            bilan['raison'] = "Aucun appareil enregistré pour ce compte (l'app n'a pas envoyé son jeton FCM)."
            return bilan

        str_data = {k: str(v) for k, v in (data or {}).items()}
        if appel:
            # Appel entrant : message « données » au format expo-notifications, affiché par l'app
            # sur le canal « calls » (importance maximale, écran verrouillé), actions Répondre / Refuser.
            android_data = {
                'title': title, 'message': body, 'body': json.dumps(str_data),
                'channelId': 'calls', 'categoryId': 'incoming_call', 'priority': 'max', 'sound': 'default',
                **str_data,
            }

        def construire(token):
            if appel:
                return messaging.Message(
                    data=android_data, token=token,
                    android=messaging.AndroidConfig(priority='high', ttl=45),
                    apns=messaging.APNSConfig(
                        headers={'apns-priority': '10', 'apns-expiration': '0'},
                        payload=messaging.APNSPayload(aps=messaging.Aps(
                            alert=messaging.ApsAlert(title=title, body=body),
                            sound='default', category='incoming_call')),
                    ),
                )
            return messaging.Message(
                notification=messaging.Notification(title=title, body=body), data=str_data, token=token,
                android=messaging.AndroidConfig(priority='high'),
                apns=messaging.APNSConfig(payload=messaging.APNSPayload(aps=messaging.Aps(sound='default'))),
            )

        # Un seul appel réseau pour tous les appareils (au lieu d'un appel par appareil)
        reponse = messaging.send_each([construire(t) for t in tokens])
        expires = []
        for token, resultat in zip(tokens, reponse.responses):
            if resultat.success:
                bilan['envoyes'] += 1
                continue
            erreur = resultat.exception
            if isinstance(erreur, messaging.UnregisteredError):
                expires.append(token)
                bilan['erreurs'].append("Jeton expiré (supprimé) : rouvrez l'application.")
            elif isinstance(erreur, messaging.SenderIdMismatchError):
                bilan['erreurs'].append("Le compte de service Firebase n'appartient pas au projet de "
                                        "l'application (attendu : servicemarket-011).")
            else:
                bilan['erreurs'].append(str(erreur)[:200])
                logger.error(f"[FCM] Erreur envoi push (utilisateur {user.id}): {erreur}")
        if expires:
            FCMDevice.objects.filter(token__in=expires).delete()
        return bilan
    except Exception as e:
        logger.error(f"[FCM] Erreur générale send_fcm_push : {e}")
        bilan['raison'] = str(e)[:200]
        return bilan
