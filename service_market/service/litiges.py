"""Résolution des litiges : une seule règle pour l'API de réservation et l'espace administration.

Avant, deux implémentations divergeaient : l'une marquait le paiement « échoué » au lieu de
« à rembourser » (le remboursement disparaissait du suivi), l'autre créditait le prestataire
même quand le paiement n'avait jamais été confirmé, sans verrou contre un double crédit.
"""
import logging

from django.db import transaction

from .models import Reservation
from .utils import reference
from .utils_notifications import create_notification

logger = logging.getLogger(__name__)


class LitigeIntrouvable(Exception):
    """La réservation n'existe pas ou n'est pas (ou plus) en litige."""


def resoudre_litige(reservation, en_faveur_du_prestataire, notes='', decision=''):
    """Clôt le litige. En faveur du prestataire : prestation terminée et fonds libérés
    (même règle qu'une fin de prestation normale). En faveur du client : réservation annulée,
    paiement Mobile Money confirmé marqué « à rembourser » (suivi dans l'administration).
    Met à jour `reservation` (instance de l'appelant) et la renvoie."""
    from .views_split.helpers import liberer_fonds_escrow

    with transaction.atomic():
        resa = (Reservation.objects.select_for_update(of=('self',))
                .select_related('paiement', 'client__user', 'service__prestataire__user')
                .filter(pk=reservation.pk, statut='en_litige').first())
        if not resa:
            raise LitigeIntrouvable()
        if en_faveur_du_prestataire:
            resa.statut = 'terminee'
            resa.save(update_fields=['statut'])
        else:
            resa.statut = 'annulee'
            resa.save(update_fields=['statut'])
            paiement = resa.paiement
            if (paiement and paiement.statut == 'confirme' and not paiement.fonds_liberes
                    and str(paiement.methode).lower() != 'cash'):
                paiement.statut = 'a_rembourser'
                paiement.save(update_fields=['statut'])

    if en_faveur_du_prestataire:
        liberer_fonds_escrow(resa)  # verrouillé et idempotent
        if resa.paiement_id:
            resa.paiement.refresh_from_db()

    ref = reference('RES', resa.pk)
    precision = f" Décision : {decision}" if decision else ''
    if en_faveur_du_prestataire:
        montant = f" Le solde de {resa.paiement.montant_prestataire} FCFA a été crédité sur votre compte." \
            if resa.paiement_id and resa.paiement.fonds_liberes else ''
        create_notification(resa.service.prestataire.user,
                            f"Le litige sur la réservation {ref} a été résolu en votre faveur.{montant}{precision}",
                            'paiement')
        create_notification(resa.client.user,
                            f"Le litige sur la réservation {ref} a été résolu en faveur du prestataire.{precision}",
                            'systeme')
    else:
        rembourse = resa.paiement_id and resa.paiement.statut == 'a_rembourser'
        create_notification(resa.client.user,
                            f"Le litige sur la réservation {ref} a été résolu en votre faveur."
                            + (f" Votre remboursement de {resa.montant} FCFA est en cours de traitement." if rembourse else '')
                            + precision,
                            'paiement')
        create_notification(resa.service.prestataire.user,
                            f"Le litige sur la réservation {ref} a été résolu en faveur du client. "
                            f"La réservation est annulée.{precision}",
                            'systeme')
    if notes:
        logger.info(f"Litige {ref} résolu ({'prestataire' if en_faveur_du_prestataire else 'client'}). Notes : {notes}")

    # L'instance de l'appelant reflète l'état final (réponse sans relecture)
    reservation.statut = resa.statut
    if resa.paiement_id:
        reservation.paiement = resa.paiement
    return reservation
