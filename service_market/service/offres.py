"""Offre commerciale de Service Market (Togo) : SEULE source des prix, limites et commissions.

Principes (voir le business plan) :
- Utiliser l'application est gratuit et sans limite : réserver, commander, demander une course.
- La plateforme gagne quand quelqu'un est payé : commission sur chaque prestation, vente
  en boutique et course.
- Les formules payantes donnent plus de capacité, une commission plus basse et plus de
  visibilité ; elles ne débloquent jamais le droit de travailler.
- La confiance ne se vend pas : la vérification d'identité est gratuite.
- Formule et portefeuille appartiennent au COMPTE : une même personne peut être artisan,
  tenir une boutique et livrer ; un client peut ouvrir sa boutique ou devenir livreur.

Toute valeur affichée dans l'application vient de offre_publique() (GET /api/offres/).
"""
from decimal import Decimal

from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied

# Formules des comptes qui vendent (artisan et / ou boutique). None = sans limite.
FORMULES = {
    'gratuit': {
        'nom': 'Essentiel',
        'accroche': 'Pour démarrer',
        'prix': {},
        'commission_services': 10,   # % de chaque prestation
        'commission_boutique': 6,    # % des produits vendus
        'max_services': 2,
        'max_produits': 10,
        'max_offres_devis': 3,       # offres de devis envoyées par mois
        'gros_travaux': False,       # peut répondre aux demandes de gros travaux
        'priorite': 0,               # rang dans les recherches (plus haut = plus visible)
        'badge': None,
    },
    'pro': {
        'nom': 'Pro',
        'accroche': 'Pour les artisans et boutiques réguliers',
        'prix': {'semaine': 1000, 'mois': 3000},
        'commission_services': 8,
        'commission_boutique': 4,
        'max_services': 8,
        'max_produits': 50,
        'max_offres_devis': 20,
        'gros_travaux': True,
        'priorite': 1,
        'badge': 'PRO',
    },
    'entreprise': {
        'nom': 'Entreprise',
        'accroche': 'Pour les sociétés et les gros travaux',
        'prix': {'mois': 20000},
        'commission_services': 5,
        'commission_boutique': 3,
        'max_services': None,
        'max_produits': None,
        'max_offres_devis': None,
        'gros_travaux': True,
        'priorite': 2,
        'badge': 'ENTREPRISE',
        'reserve_entreprises': True,  # uniquement après vérification du RCCM et du NIF
    },
}
DUREES_JOURS = {'semaine': 7, 'mois': 30}

COMMISSION_COURSE = 15          # % de chaque course / livraison (le livreur garde 85 %)
SEUIL_PORTEFEUILLE = -2000      # en dessous : plus de nouveau travail tant que le portefeuille n'est pas rechargé
SEUIL_GROS_TRAVAUX = 500_000    # FCFA : à partir de ce budget, une demande de devis est un « gros travaux »


# ── Formule du compte ───────────────────────────────────────────────────────

def formule_active(compte):
    """Code de la formule en cours ; une formule échue repasse en Essentiel (et c'est enregistré)."""
    if compte.formule != 'gratuit' and compte.formule_expiration and compte.formule_expiration < timezone.now():
        compte.formule = 'gratuit'
        compte.formule_expiration = None
        compte.save(update_fields=['formule', 'formule_expiration'])
    return compte.formule if compte.formule in FORMULES else 'gratuit'


def regles(compte):
    return FORMULES[formule_active(compte)] if compte else FORMULES['gratuit']


def limite(compte, cle):
    """Limite de la formule (None = sans limite)."""
    return regles(compte)[cle]


def taux_services(compte):
    return regles(compte)['commission_services'] / 100


def taux_boutique(compte):
    return regles(compte)['commission_boutique'] / 100


def prix_formule(formule, duree):
    """Prix en FCFA, ou None si la formule n'existe pas pour cette durée."""
    return FORMULES.get(formule, {}).get('prix', {}).get(duree)


def peut_souscrire(compte, formule):
    """Message d'erreur si le compte ne peut pas prendre cette formule, sinon None."""
    if formule not in FORMULES or formule == 'gratuit':
        return 'Formule inconnue.'
    if FORMULES[formule].get('reserve_entreprises') and compte.entreprise_statut != 'verifiee':
        return ('La formule Entreprise est réservée aux sociétés vérifiées : '
                'envoyez d’abord votre RCCM et votre NIF depuis votre profil.')
    actuelle = formule_active(compte)
    if actuelle != 'gratuit' and actuelle != formule:
        fin = compte.formule_expiration.strftime('%d/%m/%Y') if compte.formule_expiration else ''
        return f'Votre formule {FORMULES[actuelle]["nom"]} est active jusqu’au {fin} : changez de formule à son terme.'
    return None


def activer_formule(compte, formule, duree):
    """Active (ou prolonge, si c'est la même) la formule pour la durée payée."""
    debut = timezone.now()
    if compte.formule == formule and compte.formule_expiration and compte.formule_expiration > debut:
        debut = compte.formule_expiration
    compte.formule = formule
    compte.formule_expiration = debut + timezone.timedelta(days=DUREES_JOURS[duree])
    compte.save(update_fields=['formule', 'formule_expiration'])
    return compte.formule_expiration


def priorites(ids_comptes):
    """{id du compte: rang de visibilité de sa formule en cours} (0 = Essentiel), en une requête."""
    from .models import Compte
    maintenant = timezone.now()
    rangs = {}
    for pk, formule, fin in Compte.objects.filter(pk__in=set(ids_comptes)).values_list('pk', 'formule', 'formule_expiration'):
        active = formule in FORMULES and (fin is None or fin > maintenant)
        rangs[pk] = FORMULES[formule]['priorite'] if active else 0
    return rangs


# Petit avantage de classement par rang de formule : départage des artisans de qualité proche,
# sans jamais faire passer un artisan mal noté ou lointain devant un bon artisan proche.
BONUS_CLASSEMENT = 0.04   # par rang, sur un score normalisé entre 0 et 1


# ── Portefeuille ─────────────────────────────────────────────────────────────

def _compte_modele():
    from .models import Compte
    return Compte


def crediter(compte, montant):
    """Ajoute (ou retire si négatif) un montant au portefeuille, sans conflit d'écriture."""
    montant = Decimal(str(montant))
    if not montant:
        return
    _compte_modele().objects.filter(pk=compte.pk).update(solde=F('solde') + montant)
    compte.refresh_from_db(fields=['solde'])


def crediter_plateforme(montant):
    """Revenus de la plateforme (portefeuille de l'administrateur)."""
    from .models import Administrateur
    montant = Decimal(str(montant))
    admin = Administrateur.objects.first()
    if admin and montant:
        Administrateur.objects.filter(pk=admin.pk).update(solde=F('solde') + montant)


@transaction.atomic
def prelever_commission(compte, montant):
    """Vente encaissée en espèces : la commission est prise sur le portefeuille du vendeur / livreur."""
    if montant <= 0:
        return
    crediter(compte, -montant)
    crediter_plateforme(montant)


def verifier_portefeuille(compte):
    """Refuse un nouveau travail si le portefeuille est trop en dessous de zéro."""
    compte.refresh_from_db(fields=['solde'])
    if compte.solde < SEUIL_PORTEFEUILLE:
        raise PermissionDenied(
            f'Votre portefeuille est à {int(compte.solde):,} FCFA (commissions des ventes en espèces). '
            f'Rechargez-le par Mobile Money pour accepter de nouveaux travaux.'.replace(',', ' '))


# ── Description publique (affichée par l'application) ───────────────────────

def offre_publique():
    formules = []
    for code, f in FORMULES.items():
        formules.append({
            'code': code, 'nom': f['nom'], 'accroche': f['accroche'], 'prix': f['prix'],
            'commission_services': f['commission_services'], 'commission_boutique': f['commission_boutique'],
            'max_services': f['max_services'], 'max_produits': f['max_produits'],
            'max_offres_devis': f['max_offres_devis'], 'gros_travaux': f['gros_travaux'],
            'badge': f['badge'], 'reserve_entreprises': bool(f.get('reserve_entreprises')),
        })
    return {
        'formules': formules,
        'commission_course': COMMISSION_COURSE,
        'seuil_portefeuille': SEUIL_PORTEFEUILLE,
        'seuil_gros_travaux': SEUIL_GROS_TRAVAUX,
    }


def etat_compte(compte):
    """Formule, portefeuille et entreprise du compte connecté (écran « Ma formule »)."""
    code = formule_active(compte)
    return {
        'formule': code,
        'formule_nom': FORMULES[code]['nom'],
        'formule_expiration': compte.formule_expiration,
        'solde': float(compte.solde),
        'portefeuille_bloque': compte.solde < SEUIL_PORTEFEUILLE,
        'entreprise_statut': compte.entreprise_statut,
        'raison_sociale': compte.raison_sociale,
        'motif_rejet_entreprise': compte.motif_rejet_entreprise,
        'regles': FORMULES[code],
    }
