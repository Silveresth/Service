"""Programme de fidélité — réservé aux clients.

Les points GAGNÉS sont recalculés à partir de l'activité réelle du client (rien à
falsifier côté application) ; les points DÉPENSÉS sont mémorisés sur le client.
Solde = gagnés − dépensés. Les récompenses s'échangent contre des points.
"""
from django.db.models import Count, F

from .models import Client, Reservation

# Barème (points par action réelle)
POINTS_RESERVATION = 10      # réservation terminée
MAX_RESERVATIONS_PAR_ARTISAN = 3  # au-delà, un même artisan ne rapporte plus (évite les arrangements)
POINTS_AVIS = 5              # avis laissé sur une réservation terminée
POINTS_COMMANDE = 5          # commande de matériaux terminée
POINTS_COURSE = 5            # course livrée

COMMENT_GAGNER = [
    {'action': 'Réservation terminée', 'points': POINTS_RESERVATION},
    {'action': 'Avis laissé après une prestation', 'points': POINTS_AVIS},
    {'action': 'Commande en boutique terminée', 'points': POINTS_COMMANDE},
    {'action': 'Course livrée par un zémidjan', 'points': POINTS_COURSE},
]

# Récompenses disponibles : bons de livraison payés par la plateforme, déduits
# automatiquement de la prochaine course ou livraison de commande (Client.credit_livraison).
RECOMPENSES = [
    {'code': 'livraison_500', 'titre': '500 F de réduction sur une livraison', 'cout': 40, 'credit': 500},
    {'code': 'livraison_1000', 'titre': '1 000 F de réduction sur une livraison', 'cout': 75, 'credit': 1000},
    {'code': 'livraison_2500', 'titre': '2 500 F de bons de livraison', 'cout': 170, 'credit': 2500},
]
RECOMPENSES_PAR_CODE = {r['code']: r for r in RECOMPENSES}

# Prochainement (affichées comme « bientôt » dans l'application)
A_VENIR = [
    'Déplacement de l’artisan offert',
    'Réduction sur une prestation payée par Mobile Money',
]

NIVEAUX = [  # (points gagnés minimum, code, libellé, couleur)
    (0, 'bronze', 'Bronze', '#92400e'),
    (100, 'argent', 'Argent', '#64748b'),
    (250, 'or', 'Or', '#d97706'),
    (500, 'platine', 'Platine', '#6366f1'),
]


def points_gagnes(client):
    terminees = Reservation.objects.filter(client=client, statut='terminee')
    par_artisan = terminees.values('service__prestataire').annotate(n=Count('id'))
    reservations = sum(min(r['n'], MAX_RESERVATIONS_PAR_ARTISAN) for r in par_artisan)
    avis = terminees.filter(evaluation__isnull=False).count()
    total = reservations * POINTS_RESERVATION + avis * POINTS_AVIS
    try:
        from commerce.models import Commande, Course
        total += Commande.objects.filter(client=client.user, statut='terminee').count() * POINTS_COMMANDE
        total += Course.objects.filter(demandeur=client.user, type='course', statut='livree').count() * POINTS_COURSE
    except ImportError:  # application commerce absente
        pass
    return total


def solde_points(client):
    return max(0, points_gagnes(client) - client.points_utilises)


def niveau(gagnes):
    courant = NIVEAUX[0]
    suivant = None
    for palier in NIVEAUX:
        if gagnes >= palier[0]:
            courant = palier
        elif suivant is None:
            suivant = palier
    return courant, suivant


def resume(client):
    gagnes = points_gagnes(client)
    solde = max(0, gagnes - client.points_utilises)
    (_, code, libelle, couleur), suivant = niveau(gagnes)
    return {
        'points': solde,
        'points_gagnes': gagnes,
        'points_utilises': client.points_utilises,
        'niveau': code,
        'niveau_label': libelle,
        'niveau_color': couleur,
        'next_level_points': suivant[0] if suivant else None,
        'progress_pct': min(100, round(gagnes * 100 / suivant[0])) if suivant else 100,
        'recompenses': [{**r, 'disponible': solde >= r['cout']} for r in RECOMPENSES],
        'credit_livraison': client.credit_livraison,
        'a_venir': A_VENIR,
        'comment_gagner': COMMENT_GAGNER,
    }


def echanger(client, code):
    """Échange des points contre une récompense ; False si le solde ne suffit pas."""
    r = RECOMPENSES_PAR_CODE.get(code)
    if not r or not depenser(client, r['cout']):
        return False
    from .models import Client
    Client.objects.filter(pk=client.pk).update(credit_livraison=F('credit_livraison') + r['credit'])
    client.refresh_from_db(fields=['credit_livraison'])
    return True


def utiliser_credit_livraison(compte, prix):
    """Part du prix d'une livraison couverte par les bons du client (et décomptée)."""
    from django.db import transaction
    from .models import Client
    with transaction.atomic():
        c = Client.objects.select_for_update().filter(user=compte).first()
        if not c or not c.credit_livraison or prix <= 0:
            return 0
        remise = min(c.credit_livraison, prix)
        c.credit_livraison -= remise
        c.save(update_fields=['credit_livraison'])
    return remise


def rendre_credit_livraison(compte, montant):
    """Commande ou course annulée : le bon de livraison utilisé est rendu au client."""
    from .models import Client
    if montant > 0:
        Client.objects.filter(user=compte).update(credit_livraison=F('credit_livraison') + montant)


def depenser(client, cout):
    """Décompte atomique des points ; False si le solde ne suffit plus."""
    from django.db import transaction
    with transaction.atomic():
        c = Client.objects.select_for_update().get(pk=client.pk)
        if points_gagnes(c) - c.points_utilises < cout:
            return False
        c.points_utilises += cout
        c.save(update_fields=['points_utilises'])
    client.points_utilises = c.points_utilises
    return True
