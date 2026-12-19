"""Blocage entre utilisateurs : règle unique, appliquée aux messages, appels, réservations et devis."""
from django.db.models import Q

from .models import Blocage, Reservation, Service

# La même phrase dans les deux sens : la personne bloquée n'apprend pas qui a bloqué l'autre
MESSAGE_BLOCAGE = 'Vous ne pouvez plus échanger avec cette personne.'


def est_bloque(compte_a, compte_b):
    """Vrai si l'un des deux comptes (identifiants) a bloqué l'autre."""
    return Blocage.objects.filter(Q(auteur_id=compte_a, bloque_id=compte_b)
                                  | Q(auteur_id=compte_b, bloque_id=compte_a)).exists()


def reservation_bloquee(reservation):
    return est_bloque(reservation.client.user_id, reservation.service.prestataire.user_id)


def comptes_bloques(compte_id):
    """Identifiants des comptes avec lesquels ce compte n'échange plus (dans les deux sens)."""
    paires = Blocage.objects.filter(Q(auteur_id=compte_id) | Q(bloque_id=compte_id)).values_list('auteur_id', 'bloque_id')
    return {b if a == compte_id else a for a, b in paires}


def peut_viser(user, compte):
    """Compte que `user` a pu rencontrer : professionnel public, ou autre partie d'une réservation.
    (Sinon, un identifiant essayé au hasard révélerait le nom de n'importe quel client.)"""
    if Service.objects.filter(prestataire__user=compte).exists() or hasattr(compte, 'boutique'):
        return True
    return Reservation.objects.filter(Q(client__user=user, service__prestataire__user=compte)
                                      | Q(client__user=compte, service__prestataire__user=user)).exists()
