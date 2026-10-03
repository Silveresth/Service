"""Tickets d'ouverture des connexions temps réel (WebSocket).

Un navigateur ou une application ne peut pas envoyer d'en-tête Authorization à l'ouverture d'un
WebSocket : le jeton passait donc dans l'URL (?token=…), et un jeton de connexion valable 12 h se
retrouvait dans les journaux d'accès. On l'échange maintenant contre un ticket signé :
- notifications et chat : valable 60 secondes, utilisable une seule fois ;
- appel audio : lié à UNE réservation, réutilisable 3 heures (la page d'appel se reconnecte
  seule après une coupure réseau), inutilisable pour une autre connexion.
"""
import secrets

from django.core import signing
from django.core.cache import cache

SEL = 'service-market-ws'
DUREE_SECONDES = 60
DUREE_APPEL_SECONDES = 3 * 3600


def nouveau_ticket(compte, reservation_id=None):
    donnees = {'u': compte.pk, 'n': secrets.token_urlsafe(12)}
    if reservation_id is not None:
        donnees['r'] = int(reservation_id)
    return signing.dumps(donnees, salt=SEL)


def compte_du_ticket(ticket, reservation_id=None):
    """Identifiant du compte si le ticket est valide pour cette connexion ; sinon None."""
    try:
        brut = signing.loads(ticket, salt=SEL, max_age=DUREE_APPEL_SECONDES)
    except signing.BadSignature:  # inclut SignatureExpired
        return None
    if 'r' in brut:
        # Ticket d'appel : seulement pour la réservation prévue
        if reservation_id is None or int(reservation_id) != brut['r']:
            return None
        return brut['u']
    try:
        signing.loads(ticket, salt=SEL, max_age=DUREE_SECONDES)
    except signing.BadSignature:
        return None
    # Usage unique : une copie (journal, rejeu) est refusée
    if not cache.add(f'ticket_ws:{brut["n"]}', 1, DUREE_SECONDES * 2):
        return None
    return brut['u']
