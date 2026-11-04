import re
import hmac
import logging
import requests

logger = logging.getLogger(__name__)

# ── Paiements Mobile Money (PayGate Global) ───────────────────────────────────
PAYGATE_PAY_URL = "https://paygateglobal.com/api/v1/pay"
PAYGATE_STATUS_URL = "https://paygateglobal.com/api/v2/status"
RESEAUX_PAYGATE = {'FLOOZ', 'TMONEY'}

# Bornes métier (FCFA, montants entiers — le XOF n'a pas de décimales, ISO 4217)
MONTANT_MIN_FCFA = 100
MONTANT_MAX_FCFA = 2_000_000


def normaliser_telephone_togo(numero):
    """Retourne le numéro togolais sur 8 chiffres (sans indicatif) ou None.
    Accepte « 90 00 00 00 », « +228 90000000 », « 00228… »."""
    if not numero:
        return None
    chiffres = re.sub(r'\D', '', str(numero))
    if chiffres.startswith('00228'):
        chiffres = chiffres[5:]
    elif chiffres.startswith('228') and len(chiffres) == 11:
        chiffres = chiffres[3:]
    if re.fullmatch(r'[279]\d{7}', chiffres):
        return chiffres
    return None


def normaliser_reseau(network):
    """'flooz'/'tmoney'/'mix' → réseau PayGate ('FLOOZ' | 'TMONEY') ou None."""
    n = str(network or '').strip().upper()
    if n in ('MIX', 'MIXX', 'YAS', 'T-MONEY', 'TMONEY'):
        return 'TMONEY'
    return n if n in RESEAUX_PAYGATE else None


def valider_montant_fcfa(montant):
    """Retourne le montant entier en FCFA s'il est valide, sinon None."""
    try:
        valeur = float(montant)
    except (TypeError, ValueError):
        return None
    if valeur != valeur or valeur in (float('inf'), float('-inf')):  # NaN / infini
        return None
    if not valeur.is_integer():
        return None
    valeur = int(valeur)
    if valeur < MONTANT_MIN_FCFA or valeur > MONTANT_MAX_FCFA:
        return None
    return valeur


TAILLES_MAX_MEDIA = {'image': 10 * 1024 * 1024, 'audio': 15 * 1024 * 1024, 'video': 50 * 1024 * 1024}


def fichier_media_valide(fichier, types_autorises):
    """Vérifie le type MIME déclaré et la taille d'un fichier envoyé.
    types_autorises : iterable parmi 'image', 'audio', 'video'."""
    if not fichier:
        return True
    type_mime = (getattr(fichier, 'content_type', '') or '').lower()
    famille = type_mime.split('/')[0]
    if famille not in types_autorises:
        return False
    return fichier.size <= TAILLES_MAX_MEDIA.get(famille, 10 * 1024 * 1024)


def serveurs_ice():
    """Serveurs STUN/TURN pour les appels internes. Avec un compte Metered
    (METERED_DOMAIN + METERED_API_KEY), des identifiants TURN temporaires sont
    récupérés et mis en cache 30 min ; sinon configuration statique des settings."""
    from django.conf import settings
    from django.core.cache import cache
    serveurs = list(settings.WEBRTC_ICE_SERVERS)
    domaine = getattr(settings, 'METERED_DOMAIN', '')
    cle = getattr(settings, 'METERED_API_KEY', '')
    if not (domaine and cle):
        return serveurs
    turn = cache.get('ice_metered')
    if turn is None:
        try:
            import requests
            domaine = domaine.replace('https://', '').replace('http://', '').strip('/')
            r = requests.get(f"https://{domaine}/api/v1/turn/credentials", params={'apiKey': cle}, timeout=5)
            r.raise_for_status()
            turn = [s for s in r.json() if isinstance(s, dict) and s.get('urls')]
            cache.set('ice_metered', turn, 30 * 60)
        except Exception as e:
            logger.error(f"[WebRTC] Identifiants TURN Metered indisponibles : {e}")
            turn = []
            cache.set('ice_metered', turn, 60)
    return serveurs + turn


def paiements_simules():
    """Mode simulation : uniquement en DEBUG, ou si SIMULATE_PAYMENTS est
    explicitement activé (environnement de test). Dans ce mode aucun argent
    réel ne circule, les retraits sont donc refusés (voir DemandeRetraitViewSet)."""
    from django.conf import settings
    return bool(settings.DEBUG or getattr(settings, 'SIMULATE_PAYMENTS', False))


def secret_egal(fourni, attendu):
    """Comparaison à temps constant (évite les attaques temporelles)."""
    return bool(attendu) and hmac.compare_digest(str(fourni or ''), str(attendu))


def verifier_statut_paygate(identifier):
    """Vérification serveur-à-serveur de l'état d'une transaction auprès de
    PayGate (on ne fait jamais confiance au seul contenu d'un callback).
    Retourne le dict PayGate ({'status': 0 = succès, 'amount', ...}) ou None."""
    from django.conf import settings
    if not settings.PAYGATE_TOKEN:
        return None
    try:
        resp = requests.post(
            PAYGATE_STATUS_URL,
            json={'auth_token': settings.PAYGATE_TOKEN, 'identifier': identifier},
            timeout=15,
        )
        if resp.status_code != 200:
            logger.error(f"PayGate status HTTP {resp.status_code} pour {identifier}")
            return None
        return resp.json()
    except Exception as e:
        logger.error(f"PayGate status injoignable pour {identifier}: {e}")
        return None


def demander_paiement_paygate(phone_number, amount, network, identifier, description):
    """Initie un paiement PayGate. Retourne (data, None) ou (None, message_erreur).
    Les messages renvoyés au client ne contiennent jamais la réponse brute du
    prestataire de paiement (pas de fuite d'informations techniques)."""
    from django.conf import settings
    if not settings.PAYGATE_TOKEN:
        logger.error("PAYGATE_TOKEN non configuré : paiement impossible.")
        return None, "Le paiement Mobile Money est momentanément indisponible."
    try:
        resp = requests.post(
            PAYGATE_PAY_URL,
            json={
                'auth_token': settings.PAYGATE_TOKEN,
                'phone_number': phone_number,
                'amount': int(amount),
                'network': network,
                'identifier': identifier,
                'description': description,
            },
            timeout=15,
        )
        data = resp.json()
    except Exception as e:
        logger.error(f"Erreur réseau PayGate ({identifier}): {e}")
        return None, "Le service de paiement est injoignable. Réessayez dans quelques instants."

    if data.get('status') not in (0, '0'):
        logger.warning(f"PayGate refus ({identifier}): {data}")
        erreurs = {
            4: "Paramètres invalides : vérifiez le numéro et le réseau.",
            6: "Cette transaction existe déjà.",
        }
        try:
            code = int(data.get('status'))
        except (TypeError, ValueError):
            code = None
        return None, erreurs.get(code, "Le paiement a été refusé par l'opérateur.")
    return data, None

def check_email_existence(email):
    """
    Checks if the email is syntactically valid and if its domain has MX or A records.
    Returns (is_valid, error_message).
    """
    if not email:
        return False, "L'email est requis."
    
    # 1. Syntactic check
    if not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email):
        return False, "Format d'email invalide."
    
    # Extract domain
    domain = email.split('@')[-1].strip().lower()
    
    # 2. Check MX records via Google DNS over HTTPS (DoH) API
    try:
        # Query Google DNS over HTTPS API for MX records
        url = f"https://dns.google/resolve?name={domain}&type=MX"
        response = requests.get(url, timeout=3.0)
        if response.status_code == 200:
            data = response.json()
            status = data.get('Status')
            if status == 0:
                answer = data.get('Answer', [])
                # Check if any record has type 15 (MX record)
                has_mx = any(record.get('type') == 15 for record in answer)
                if not has_mx:
                    # Fallback: check A record
                    url_a = f"https://dns.google/resolve?name={domain}&type=A"
                    response_a = requests.get(url_a, timeout=3.0)
                    if response_a.status_code == 200:
                        data_a = response_a.json()
                        if data_a.get('Status') == 0 and data_a.get('Answer'):
                            has_mx = True # Domain exists and resolves to an IP
                            
                if not has_mx:
                    return False, "Le domaine de cet email n'a pas de serveur de messagerie valide."
            else:
                return False, "Le nom de domaine de cet email n'existe pas."
    except Exception:
        # Fallback on network/API failure - do not block registration
        pass
        
    return True, None


def send_resend_email(subject, body_text, body_html, to_email):
    """
    Envoie un email en utilisant l'API Resend.
    """
    from django.conf import settings
    import requests
    import logging
    
    logger = logging.getLogger(__name__)
    api_key = getattr(settings, 'RESEND_API_KEY', '')
    if not api_key:
        logger.warning("RESEND_API_KEY non configurée. Impossible d'envoyer l'email via Resend.")
        return False

    url = "https://api.resend.com/emails"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    
    from_email = settings.DEFAULT_FROM_EMAIL or "noreply@servicemarket.tg"
    if "<" not in from_email:
        from_email = f"Service Market <{from_email}>"

    payload = {
        "from": from_email,
        "to": [to_email],
        "subject": subject,
        "text": body_text,
    }
    if body_html:
        payload["html"] = body_html

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=5.0)
        if response.status_code in [200, 201]:
            logger.info(f"Email envoyé avec succès via Resend à {to_email}")
            return True
        else:
            logger.error(f"Erreur API Resend: {response.status_code} - {response.text}")
            return False
    except Exception as e:
        logger.error(f"Échec envoi email via Resend : {e}")
        return False


def reference(prefixe, pk):
    """Référence publique d'un objet (ex. « CMD-7K3QF2 ») à afficher à la place de son
    numéro interne : impossible à deviner ou à énumérer, et elle ne révèle pas le
    volume d'activité (contrairement à #1, #2, #3…). Calculée avec SECRET_KEY."""
    import base64
    import hashlib
    import hmac
    from django.conf import settings
    if pk is None:
        return ''
    brut = hmac.new(settings.SECRET_KEY.encode(), f'{prefixe}:{pk}'.encode(), hashlib.sha256).digest()
    return f'{prefixe}-{base64.b32encode(brut).decode()[:6]}'


def comptes_par_telephone(valeur):
    """Comptes dont le numéro correspond, quelle que soit l'écriture : « 90000000 »,
    « 90 00 00 00 » et « +228 90 00 00 00 » désignent le même numéro (comparaison sur
    les 8 derniers chiffres, longueur d'un numéro togolais)."""
    import re
    from .models import Compte
    chiffres = re.sub(r'\D', '', str(valeur or ''))
    if len(chiffres) < 8:
        return Compte.objects.none()
    motif = r'\D*'.join(chiffres[-8:]) + r'\D*$'
    return Compte.objects.filter(telephone__regex=motif)
