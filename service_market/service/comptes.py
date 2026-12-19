"""Suppression de compte (exigence Google Play et App Store).

On n'efface pas la ligne du compte : les réservations, paiements, commandes et courses doivent
rester consultables (obligations comptables, litiges, relevés de l'autre partie). Le compte est
ANONYMISÉ : données personnelles et documents effacés, connexion impossible, jetons révoqués.
"""
from django.db import transaction
from django.db.models import Q
import logging

logger = logging.getLogger(__name__)

STATUTS_RESERVATION_ACTIFS = ['en_attente', 'en_attente_paiement', 'confirmee', 'en_cours', 'en_litige']


def refus_suppression(compte):
    """Message expliquant pourquoi le compte ne peut pas encore être supprimé, ou None."""
    from commerce.models import Commande, Course
    from .models import Paiement, Reservation
    compte.refresh_from_db(fields=['solde'])
    if compte.solde > 0:
        return (f'Il reste {int(compte.solde)} FCFA sur votre portefeuille : demandez un retrait '
                f'avant de supprimer votre compte.')
    if compte.solde < 0:
        return (f'Votre portefeuille est à {int(compte.solde)} FCFA (commissions dues) : '
                f'rechargez-le avant de supprimer votre compte.')
    if Reservation.objects.filter(Q(client__user=compte) | Q(service__prestataire__user=compte),
                                  statut__in=STATUTS_RESERVATION_ACTIFS).exists():
        return 'Terminez ou annulez vos réservations en cours avant de supprimer votre compte.'
    if Commande.objects.filter(Q(client=compte) | Q(boutique__proprietaire=compte),
                               statut__in=['en_attente', 'confirmee', 'prete', 'en_livraison']).exists():
        return 'Terminez ou annulez vos commandes en cours avant de supprimer votre compte.'
    if Course.objects.filter(Q(demandeur=compte) | Q(livreur__compte=compte),
                             statut__in=['en_attente', 'acceptee', 'recuperee']).exists():
        return 'Terminez ou annulez vos courses en cours avant de supprimer votre compte.'
    if Paiement.objects.filter(Q(reservation__client__user=compte) | Q(compte=compte),
                               statut__in=['pending', 'a_rembourser']).exists():
        return 'Un paiement est en cours ou un remboursement vous est dû : réessayez quand il sera réglé.'
    return None


def _effacer_fichiers(objet, champs):
    for champ in champs:
        fichier = getattr(objet, champ, None)
        if fichier:
            try:
                fichier.delete(save=False)
            except Exception:  # fichier déjà absent du stockage : rien à faire
                pass
            setattr(objet, champ, None)


@transaction.atomic
def anonymiser_compte(compte):
    """Efface les données personnelles du compte et le rend inutilisable (irréversible)."""
    from commerce.models import Boutique, Livreur
    from .models import Blocage, FCMDevice, Favori, Prestataire, Service

    _effacer_fichiers(compte, ['photo_profil', 'document_rccm'])
    p = Prestataire.objects.filter(user=compte).first()
    if p:
        _effacer_fichiers(p, ['photo', 'document_identite', 'document_identite_verso', 'selfie',
                              'photo_atelier', 'document_certification'])
        p.numero_flooz = p.numero_mix = p.adresse = p.nom_atelier = ''
        p.save()
        Service.objects.filter(prestataire=p).update(disponibilite=False)
        p.ateliers.update(est_actif=False, telephone='', adresse='')
    livreur = Livreur.objects.filter(compte=compte).first()
    if livreur:
        _effacer_fichiers(livreur, list(Livreur.DOCUMENTS))
        livreur.statut, livreur.disponible, livreur.immatriculation = 'suspendu', False, ''
        livreur.save()
    Boutique.objects.filter(proprietaire=compte).update(statut='suspendue', telephone='', adresse='')

    compte.username = f'supprime_{compte.pk}'
    compte.email = None
    compte.apple_id = None
    compte.first_name = compte.last_name = ''
    compte.telephone = compte.adresse = ''
    compte.raison_sociale = compte.rccm = compte.nif = ''
    compte.telephone_verifie = False
    compte.is_active = False
    compte.set_unusable_password()
    compte.save()

    FCMDevice.objects.filter(user=compte).delete()
    Favori.objects.filter(client__user=compte).delete()
    Blocage.objects.filter(Q(auteur=compte) | Q(bloque=compte)).delete()
    revoquer_sessions(compte)


def revoquer_sessions(compte):
    """Met en liste noire toutes les sessions (jetons de rafraîchissement) du compte en
    UNE insertion groupée (avant : deux requêtes par jeton émis, soit parfois des centaines)."""
    from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
    try:
        a_revoquer = OutstandingToken.objects.filter(user=compte, blacklistedtoken__isnull=True).values_list('pk', flat=True)
        BlacklistedToken.objects.bulk_create([BlacklistedToken(token_id=pk) for pk in a_revoquer],
                                             ignore_conflicts=True)
    except Exception as e:
        logger.error(f"Révocation des sessions du compte {compte.pk} impossible : {e}")
