"""Codes à usage unique (OTP) : vérification du téléphone et double
authentification des retraits (recommandations OWASP ASVS V2.7 / NIST SP 800-63B) :
- code aléatoire à 6 chiffres issu d'un générateur cryptographique ;
- seule une empreinte HMAC-SHA256 est stockée ;
- validité 10 minutes, 5 essais maximum, usage unique ;
- limitation d'envoi (1 code / minute, 5 codes / heure et par objet).
"""
import hashlib
import hmac
import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.db.models import F
from django.utils import timezone

from .models import CodeVerification

logger = logging.getLogger(__name__)

DUREE_VALIDITE = timedelta(minutes=10)
ESSAIS_MAX = 5
DELAI_RENVOI = timedelta(seconds=60)
ENVOIS_MAX_PAR_HEURE = 5


class ErreurCode(Exception):
    """Erreur présentable à l'utilisateur (message en français)."""

    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def _empreinte(user_id, objet, code):
    cle = settings.SECRET_KEY.encode()
    return hmac.new(cle, f"{user_id}:{objet}:{code}".encode(), hashlib.sha256).hexdigest()


def _envoyer_sms(telephone, message):
    from .utils_notifications import envoyer_sms
    return envoyer_sms(telephone, message)


def _numero_e164(telephone):
    from .utils_notifications import _normalize_phone
    return _normalize_phone(telephone)  # +228XXXXXXXX


def _whatsapp_meta(telephone, code):
    """WhatsApp Cloud API (Meta) : envoi du modèle d'authentification approuvé."""
    jeton = getattr(settings, 'WHATSAPP_TOKEN', '')
    numero_id = getattr(settings, 'WHATSAPP_PHONE_NUMBER_ID', '')
    if not (jeton and numero_id):
        return False
    import requests
    corps = {
        'messaging_product': 'whatsapp',
        'to': _numero_e164(telephone).lstrip('+'),
        'type': 'template',
        'template': {
            'name': settings.WHATSAPP_TEMPLATE_OTP,
            'language': {'code': settings.WHATSAPP_TEMPLATE_LANG},
            'components': [
                {'type': 'body', 'parameters': [{'type': 'text', 'text': code}]},
                # Bouton « Copier le code » des modèles d'authentification
                {'type': 'button', 'sub_type': 'url', 'index': '0',
                 'parameters': [{'type': 'text', 'text': code}]},
            ],
        },
    }
    try:
        r = requests.post(
            f"https://graph.facebook.com/{settings.WHATSAPP_API_VERSION}/{numero_id}/messages",
            json=corps, headers={'Authorization': f'Bearer {jeton}'}, timeout=10)
        if r.status_code >= 400:
            # Détail de l'erreur Meta sans le numéro ni le code (données sensibles)
            logger.error(f"[WhatsApp] Refus Meta {r.status_code} : {r.text[:300]}")
            return False
        return True
    except Exception as e:
        logger.error(f"[WhatsApp] Envoi impossible : {e}")
        return False


def _whatsapp_twilio(telephone, code, texte):
    """WhatsApp via Twilio (modèle approuvé si TWILIO_WHATSAPP_CONTENT_SID, sinon texte : bac à sable)."""
    sid = getattr(settings, 'TWILIO_ACCOUNT_SID', '')
    jeton = getattr(settings, 'TWILIO_AUTH_TOKEN', '')
    expediteur = getattr(settings, 'TWILIO_WHATSAPP_FROM', '')
    if not (sid and jeton and expediteur):
        return False
    try:
        import json
        from twilio.rest import Client as TwilioClient
        params = {'from_': expediteur if expediteur.startswith('whatsapp:') else f'whatsapp:{expediteur}',
                  'to': f"whatsapp:{_numero_e164(telephone)}"}
        content_sid = getattr(settings, 'TWILIO_WHATSAPP_CONTENT_SID', '')
        if content_sid:
            params.update(content_sid=content_sid, content_variables=json.dumps({'1': code}))
        else:
            params['body'] = texte
        TwilioClient(sid, jeton).messages.create(**params)
        return True
    except Exception as e:
        logger.error(f"[WhatsApp Twilio] Envoi impossible : {e}")
        return False


def _envoyer_whatsapp(telephone, code, texte):
    return bool(telephone) and (_whatsapp_meta(telephone, code) or _whatsapp_twilio(telephone, code, texte))


def _envoyer_email(email, sujet, message):
    """Resend (API HTTPS) en priorité, SMTP en secours : les ports SMTP sortants
    peuvent être bloqués par l'hébergeur."""
    if not email:
        return False
    if getattr(settings, 'RESEND_API_KEY', ''):
        from .utils import send_resend_email
        if send_resend_email(sujet, message, None, email):
            return True
    from django.core.mail import send_mail
    try:
        return send_mail(sujet, message, settings.DEFAULT_FROM_EMAIL, [email], fail_silently=False) > 0
    except Exception as e:
        logger.error(f"[OTP] Email non envoyé (utilisateur) : {e}")
        return False


def masquer(valeur, visibles=2):
    valeur = str(valeur or '')
    if '@' in valeur:
        nom, domaine = valeur.split('@', 1)
        return f"{nom[:1]}***@{domaine}"
    return f"{'*' * max(len(valeur) - visibles, 0)}{valeur[-visibles:]}"


def envoyer_code(user, objet):
    """Génère et envoie un code. Retourne {'canal', 'destination'} (masquée)."""
    maintenant = timezone.now()
    recents = CodeVerification.objects.filter(user=user, objet=objet, cree_le__gte=maintenant - timedelta(hours=1))
    if recents.filter(cree_le__gte=maintenant - DELAI_RENVOI).exists():
        raise ErreurCode("Un code vient d'être envoyé. Patientez une minute avant d'en demander un autre.", 429)
    if recents.count() >= ENVOIS_MAX_PAR_HEURE:
        raise ErreurCode("Trop de codes demandés. Réessayez dans une heure.", 429)

    code = f"{secrets.randbelow(10 ** 6):06d}"
    texte = {
        'telephone': f"Service Market : votre code de vérification est {code}. Il expire dans 10 minutes.",
        'retrait': f"Service Market : code de confirmation de retrait {code} (valable 10 min). "
                   f"Ne le communiquez à personne, même à notre équipe.",
        'reset': f"Service Market : code de réinitialisation de votre mot de passe {code} (valable 10 min). "
                 f"Si vous n'avez rien demandé, ignorez ce message.",
        'suppression': f"Service Market : code de confirmation de la SUPPRESSION de votre compte {code} "
                       f"(valable 10 min). Si vous n'avez rien demandé, ignorez ce message.",
    }[objet]
    sujet = {
        'telephone': "Service Market — vérification du numéro",
        'retrait': "Service Market — code de confirmation de retrait",
        'reset': "Service Market — réinitialisation du mot de passe",
        'suppression': "Service Market — suppression de votre compte",
    }[objet]

    def par_telephone():
        if _envoyer_whatsapp(user.telephone, code, texte):
            return 'whatsapp'
        if _envoyer_sms(user.telephone, texte):
            return 'sms'
        return None

    canal = None
    if objet == 'telephone':
        # Prouver la possession du numéro : uniquement WhatsApp ou SMS
        canal = par_telephone()
        if not canal:
            raise ErreurCode("L'envoi par WhatsApp ou SMS n'est pas encore disponible. Réessayez plus tard.", 503)
    else:
        # Retrait / mot de passe : le téléphone n'est utilisé que s'il a été VÉRIFIÉ.
        # Sinon, un numéro modifié sur un compte piraté recevrait les codes.
        if user.telephone_verifie:
            canal = par_telephone()
        if not canal and _envoyer_email(user.email, sujet, texte):
            canal = 'email'
        if not canal:
            raise ErreurCode("Impossible d'envoyer le code (ni WhatsApp, ni SMS, ni email disponible).", 503)
    destination = masquer(user.email) if canal == 'email' else masquer(user.telephone)

    # Un seul code valide à la fois
    CodeVerification.objects.filter(user=user, objet=objet, utilise=False).update(utilise=True)
    CodeVerification.objects.create(
        user=user, objet=objet, empreinte=_empreinte(user.id, objet, code),
        expire_le=maintenant + DUREE_VALIDITE,
    )
    return {'canal': canal, 'destination': destination}


def verifier_code(user, objet, code):
    """Consomme le code s'il est valide ; lève ErreurCode sinon."""
    code = str(code or '').strip()
    if not (len(code) == 6 and code.isdigit()):
        raise ErreurCode("Code invalide : 6 chiffres attendus.")
    otp = (CodeVerification.objects
           .filter(user=user, objet=objet, utilise=False, expire_le__gt=timezone.now())
           .order_by('-cree_le').first())
    if not otp:
        raise ErreurCode("Code expiré ou inexistant. Demandez un nouveau code.")
    if otp.tentatives >= ESSAIS_MAX:
        raise ErreurCode("Trop d'essais. Demandez un nouveau code.", 429)
    if not hmac.compare_digest(otp.empreinte, _empreinte(user.id, objet, code)):
        # Incrément atomique : deux essais simultanés comptent bien pour deux
        CodeVerification.objects.filter(pk=otp.pk).update(tentatives=F('tentatives') + 1)
        restants = ESSAIS_MAX - otp.tentatives - 1
        raise ErreurCode(f"Code incorrect. {restants} essai(s) restant(s)." if restants > 0
                         else "Code incorrect. Demandez un nouveau code.")
    # Usage unique (mise à jour conditionnelle : pas de double consommation concurrente)
    if not CodeVerification.objects.filter(pk=otp.pk, utilise=False).update(utilise=True):
        raise ErreurCode("Code déjà utilisé.")
    return True
