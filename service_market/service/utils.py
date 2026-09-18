import re
import requests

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

