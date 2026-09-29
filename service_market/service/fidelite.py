"""Programme de fidélité — réservé aux clients.

Les points GAGNÉS sont recalculés à partir de l'activité réelle du client (rien à
falsifier côté application) ; les points DÉPENSÉS sont mémorisés sur le client.
Solde = gagnés − dépensés. Les récompenses s'échangent contre des points.
"""
from django.db.models import Count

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
    {'action': 'Commande de matériaux terminée', 'points': POINTS_COMMANDE},
    {'action': 'Course livrée par un zémidjan', 'points': POINTS_COURSE},
]

# Récompenses disponibles (reduction : % sur la Formule Plus)
RECOMPENSES = [
    {'code': 'plus_20', 'titre': '-20 % sur la Formule Plus', 'cout': 50, 'reduction': 20},
    {'code': 'plus_50', 'titre': '-50 % sur la Formule Plus', 'cout': 100, 'reduction': 50},
    {'code': 'plus_offerte', 'titre': 'Formule Plus offerte pendant 30 jours', 'cout': 180, 'reduction': 100},
]
RECOMPENSES_PAR_CODE = {r['code']: r for r in RECOMPENSES}

# Prochainement (affichées comme « bientôt » dans l'application)
A_VENIR = [
    'Livraison offerte sur une commande de matériaux',
    'Déplacement de l’artisan offert',
    'Réduction sur un devis en photos',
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
        'a_venir': A_VENIR,
        'comment_gagner': COMMENT_GAGNER,
    }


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
