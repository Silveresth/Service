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

    import threading

    def send_external_notifications():
        # 2. Send native FCM push notification
        try:
            send_fcm_push(
                user=user,
                title="ServiceMarket",
                body=message,
                data={'type': notif_type}
            )
        except Exception as e:
            logger.error(f"FCM push notification failed: {e}")

        # 3. Email alert as fallback for offline users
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

        # 4. SMS via Twilio (principal) → Semoa (fallback réseau Togo) → log simulé
        telephone = getattr(user, 'telephone', None)
        if telephone:
            sms_sent = _send_sms_twilio(telephone, message)
            if not sms_sent:
                sms_sent = _send_sms_semoa(telephone, message)
            if not sms_sent:
                # Pas de numéro ni de contenu dans les logs (données personnelles)
                logger.info(f"[SMS] Aucun fournisseur SMS configuré (utilisateur {user.id}).")




    threading.Thread(target=send_external_notifications, daemon=True).start()
    return notif


def send_fcm_push(user, title, body, data=None, appel=False):
    """
    Envoie une notification push FCM à tous les appareils enregistrés de l'utilisateur.
    Nécessite firebase-admin et FIREBASE_CREDENTIALS_JSON (compte de service du
    MÊME projet Firebase que l'application mobile : servicemarket-011).

    Retourne un bilan {'envoyes', 'erreurs', 'appareils', 'raison', 'projet'}
    utilisé par le diagnostic /fcm/test/.
    """
    bilan = {'envoyes': 0, 'erreurs': [], 'appareils': 0, 'raison': None, 'projet': None}
    try:
        import firebase_admin
        from firebase_admin import credentials, messaging
        from django.conf import settings as dj_settings

        import json
        import os

        cred = None
        cred_path = getattr(dj_settings, 'FIREBASE_CREDENTIALS_PATH', None)
        cred_json = os.environ.get('FIREBASE_CREDENTIALS_JSON')

        # 1. Try to load from FIREBASE_CREDENTIALS_JSON env var
        if cred_json:
            try:
                cred_dict = json.loads(cred_json)
                cred = credentials.Certificate(cred_dict)
            except Exception as e:
                logger.error(f"[FCM] Failed to parse FIREBASE_CREDENTIALS_JSON: {e}")

        # 2. Fallback to FIREBASE_CREDENTIALS_PATH
        if not cred and cred_path:
            cleaned_path = cred_path.strip()
            if cleaned_path.startswith('{'):
                try:
                    cred_dict = json.loads(cleaned_path)
                    cred = credentials.Certificate(cred_dict)
                except Exception as e:
                    logger.error(f"[FCM] Failed to parse FIREBASE_CREDENTIALS_PATH as JSON: {e}")
            else:
                if os.path.exists(cleaned_path):
                    try:
                        cred = credentials.Certificate(cleaned_path)
                    except Exception as e:
                        logger.error(f"[FCM] Failed to load credentials file {cleaned_path}: {e}")
                else:
                    logger.error(f"[FCM] Credentials file does not exist: {cleaned_path}")

        if not cred:
            logger.warning(
                "[FCM] Identifiants Firebase absents : configurez FIREBASE_CREDENTIALS_JSON "
                "(contenu du compte de service) sur le serveur pour activer les notifications push.")
            bilan['raison'] = "FIREBASE_CREDENTIALS_JSON absent ou invalide sur le serveur."
            return bilan

        # Initialize Firebase app only once
        if not firebase_admin._apps:
            firebase_admin.initialize_app(cred)
        bilan['projet'] = getattr(cred, 'project_id', None)

        # Retrieve all active FCM tokens for this user
        from .models import FCMDevice
        tokens = list(FCMDevice.objects.filter(user=user).values_list('token', flat=True))
        bilan['appareils'] = len(tokens)
        if not tokens:
            bilan['raison'] = "Aucun appareil enregistré pour ce compte (l'app n'a pas envoyé son jeton FCM)."
            return bilan

        # Build the message payload
        str_data = {k: str(v) for k, v in (data or {}).items()}

        notification = messaging.Notification(title=title, body=body)

        if appel:
            # Appel entrant : message « données » au format expo-notifications,
            # affiché par l'app sur le canal « calls » (importance maximale,
            # écran verrouillé) avec les actions Répondre / Refuser.
            android_data = {
                'title': title,
                'message': body,
                'body': json.dumps(str_data),
                'channelId': 'calls',
                'categoryId': 'incoming_call',
                'priority': 'max',
                'sound': 'default',
                **str_data,
            }

        for token in tokens:
            try:
                if appel:
                    message = messaging.Message(
                        data=android_data,
                        token=token,
                        android=messaging.AndroidConfig(priority='high', ttl=45),
                        apns=messaging.APNSConfig(
                            headers={'apns-priority': '10', 'apns-expiration': '0'},
                            payload=messaging.APNSPayload(aps=messaging.Aps(
                                alert=messaging.ApsAlert(title=title, body=body),
                                sound='default', category='incoming_call')),
                        ),
                    )
                else:
                    message = messaging.Message(
                        notification=notification,
                        data=str_data,
                        token=token,
                        android=messaging.AndroidConfig(priority='high'),
                        apns=messaging.APNSConfig(
                            payload=messaging.APNSPayload(
                                aps=messaging.Aps(sound='default')
                            )
                        )
                    )
                messaging.send(message)
                bilan['envoyes'] += 1
            except messaging.UnregisteredError:
                # Jeton expiré : on le supprime
                FCMDevice.objects.filter(token=token).delete()
                bilan['erreurs'].append("Jeton expiré (supprimé) : rouvrez l'application.")
            except messaging.SenderIdMismatchError:
                bilan['erreurs'].append(
                    "Le compte de service Firebase n'appartient pas au projet de l'application "
                    "(attendu : servicemarket-011).")
            except Exception as e:
                bilan['erreurs'].append(str(e)[:200])
                logger.error(f"[FCM] Erreur envoi push (utilisateur {user.id}): {e}")
        return bilan

    except ImportError:
        logger.warning("[FCM] firebase-admin non installé (pip install firebase-admin).")
        bilan['raison'] = "firebase-admin n'est pas installé sur le serveur."
        return bilan
    except Exception as e:
        logger.error(f"[FCM] Erreur générale send_fcm_push : {e}")
        bilan['raison'] = str(e)[:200]
        return bilan

