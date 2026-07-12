import logging
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from .models import Notification
import datetime

logger = logging.getLogger(__name__)


def send_notification_ws(user_id, message, notif_type='systeme', level='info'):
    channel_layer = get_channel_layer()
    try:
        async_to_sync(channel_layer.group_send)(
            f"user_{user_id}",
            {
                'type': 'notification',
                'message': message,
                'notif_type': notif_type,
                'level': level,
                'created_at': str(datetime.datetime.now()),
            }
        )
    except Exception as e:
        logger.error(f"Notification WS failed for user {user_id}: {e}")


def _normalize_phone(telephone):
    """Normalise un numéro togolais vers le format E.164 (+228XXXXXXXX)."""
    t = telephone.strip().replace(' ', '').replace('-', '')
    if not t.startswith('+'):
        t = f"+228{t.lstrip('0')}"
    return t


def _send_sms_twilio(telephone, message):
    """Envoie un SMS via Twilio. Retourne True si réussi."""
    try:
        from django.conf import settings as dj_settings
        sid   = getattr(dj_settings, 'TWILIO_ACCOUNT_SID', None)
        token = getattr(dj_settings, 'TWILIO_AUTH_TOKEN', None)
        from_number = getattr(dj_settings, 'TWILIO_FROM', None) or getattr(dj_settings, 'TWILIO_PHONE_NUMBER', None)
        if not (sid and token and from_number):
            return False
        from twilio.rest import Client as TwilioClient
        to_number = _normalize_phone(telephone)
        sms_body = message[:157] + '…' if len(message) > 160 else message
        TwilioClient(sid, token).messages.create(body=sms_body, from_=from_number, to=to_number)
        logger.info(f"📲 [SMS Twilio] Envoyé au {to_number}")
        return True
    except ImportError:
        logger.warning("📦 twilio non installé. Installer avec : pip install twilio")
        return False
    except Exception as e:
        logger.error(f"📲 [SMS Twilio] Échec : {e}")
        return False


def _send_sms_semoa(telephone, message):
    """Envoie un SMS via l'API Semoa (réseau local Togo). Retourne True si réussi."""
    try:
        from django.conf import settings as dj_settings
        api_key = getattr(dj_settings, 'SEMOA_API_KEY', None)
        sender  = getattr(dj_settings, 'SEMOA_SENDER', 'ServiceMkt')
        if not api_key:
            return False
        import requests
        to_number = _normalize_phone(telephone)
        sms_body = message[:157] + '…' if len(message) > 160 else message
        resp = requests.post(
            "https://api.semoa.tg/v1/sms/send",
            json={"to": to_number, "message": sms_body, "sender": sender},
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=10
        )
        resp.raise_for_status()
        logger.info(f"📲 [SMS Semoa] Envoyé au {to_number}")
        return True
    except Exception as e:
        logger.error(f"📲 [SMS Semoa] Échec : {e}")
        return False


def create_notification(user, message, notif_type='systeme'):
    notif = Notification.objects.create(user=user, type=notif_type, message=message)

    # 1. Dispatch WS notification for active connections
    send_notification_ws(user.id, message, notif_type)

    # 2. Email alert as fallback for offline users
    if user.email:
        try:
            from django.core.mail import send_mail
            from django.conf import settings
            subject = f"ServiceMarket - [{notif_type.upper()}] Nouvelle notification"
            body = (
                f"Bonjour {user.first_name or user.username},\n\n"
                f"Vous avez reçu une nouvelle notification sur Service Market :\n"
                f"👉 {message}\n\n"
                f"Pour répondre ou en savoir plus, connectez-vous à la plateforme.\n\n"
                f"L'équipe Service Market"
            )
            send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=True)
            logger.info(f"Notification email dispatched to {user.email}")
        except Exception as e:
            logger.error(f"Failed to dispatch notification email to {user.email}: {e}")

    # 3. SMS via Twilio (principal) → Semoa (fallback réseau Togo) → log simulé
    telephone = getattr(user, 'telephone', None)
    if telephone:
        sms_sent = _send_sms_twilio(telephone, message)
        if not sms_sent:
            sms_sent = _send_sms_semoa(telephone, message)
        if not sms_sent:
            logger.info(
                f"📲 [SMS SIMULÉ – aucun provider configuré] "
                f"Destinataire : {telephone} | Message : \"{message}\"\n"
                f"  → Configurer TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM "
                f"ou SEMOA_API_KEY dans .env pour activer l'envoi réel."
            )

    return notif
