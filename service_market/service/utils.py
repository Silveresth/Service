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
