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
    from .utils_notifications import _send_sms_twilio, _send_sms_semoa
    return bool(telephone) and (_send_sms_twilio(telephone, message) or _send_sms_semoa(telephone, message))


def _envoyer_email(email, sujet, message):
    if not email:
        return False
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
    }[objet]

    if objet == 'telephone':
        # Vérifier un numéro n'a de sens que par SMS
        if not _envoyer_sms(user.telephone, texte):
            raise ErreurCode("L'envoi de SMS n'est pas encore disponible. Réessayez plus tard.", 503)
        canal, destination = 'sms', masquer(user.telephone)
    else:
        if _envoyer_sms(user.telephone, texte):
            canal, destination = 'sms', masquer(user.telephone)
        elif _envoyer_email(user.email, "Service Market — code de confirmation de retrait", texte):
            canal, destination = 'email', masquer(user.email)
        else:
            raise ErreurCode("Impossible d'envoyer le code (ni SMS ni email disponible).", 503)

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
        CodeVerification.objects.filter(pk=otp.pk).update(tentatives=otp.tentatives + 1)
        restants = ESSAIS_MAX - otp.tentatives - 1
        raise ErreurCode(f"Code incorrect. {restants} essai(s) restant(s)." if restants > 0
                         else "Code incorrect. Demandez un nouveau code.")
    # Usage unique (mise à jour conditionnelle : pas de double consommation concurrente)
    if not CodeVerification.objects.filter(pk=otp.pk, utilise=False).update(utilise=True):
        raise ErreurCode("Code déjà utilisé.")
    return True
