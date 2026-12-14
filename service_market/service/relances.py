"""Rappels automatiques envoyés par l'application (notification + push) :
profil incomplet, premières étapes, nouvelles possibilités (livreur, boutique,
devis en photos), points de fidélité à utiliser…

Règles anti-harcèlement :
- au plus UN rappel par personne tous les JOURS_ENTRE_RAPPELS jours ;
- chaque rappel a son propre délai avant de pouvoir être renvoyé ;
- un rappel n'est envoyé que s'il est encore vrai au moment de l'envoi.

Déclenchement : à l'ouverture des notifications dans l'application (au plus une
vérification toutes les 6 h par personne) et par la commande `envoyer_relances`
(à planifier une fois par jour, ex. tâche cron Render).
"""
from datetime import timedelta

from django.core.cache import cache
from django.utils import timezone

from .models import Atelier, Client, DemandeDevis, Prestataire, Relance, Reservation, Service

JOURS_ENTRE_RAPPELS = 2
INTERVALLE_VERIFICATION = 6 * 3600  # secondes

# Textes des rappels (sans valeur variable : ils sont traduits dans l'application)
MESSAGES = {
    'profil_photo': "Ajoutez une photo de profil : les artisans répondent plus vite aux profils complets.",
    'telephone': "Vérifiez votre numéro de téléphone pour sécuriser votre compte et recevoir vos codes.",
    'adresse': "Indiquez votre adresse dans votre profil pour trouver plus vite les artisans proches.",
    'premiere_reservation': "Une fuite, une panne, des travaux ? Réservez un artisan proche en deux touches.",
    'devis_photos': "Envoyez 3 photos de votre problème et recevez plusieurs prix d'artisans : essayez les devis en photos.",
    'fidelite': "Vos points de fidélité vous donnent droit à une réduction sur vos livraisons. Échangez-les dans votre profil.",
    'devenir_livreur': "Vous avez une moto ? Devenez livreur sur Service Market et gagnez de l'argent avec des courses près de chez vous.",
    'ouvrir_boutique': "Vous vendez des produits, du matériel ou des outils ? Ouvrez votre boutique sur Service Market et recevez des commandes.",
    'prest_photo': "Ajoutez une photo de profil : les clients choisissent plus souvent les artisans qui montrent leur visage.",
    'prest_service': "Publiez votre premier service pour commencer à recevoir des clients.",
    'prest_atelier': "Placez votre atelier sur la carte pour apparaître dans « Artisans à proximité ».",
    'prest_kyc': "Vérifiez votre identité : les profils vérifiés reçoivent beaucoup plus de réservations.",
    'prest_devis': "Des clients demandent des devis en photos près de chez vous : proposez votre prix.",
    'vendre_outils': "Vous avez des outils ou des matériaux en trop ? Vendez-les dans votre boutique Service Market.",
}


def _anciennete(user):
    return timezone.now() - (user.date_joined or timezone.now())


def _regles_client(user):
    """Liste ordonnée (du plus important au moins important) de (code, délai en jours, condition)."""
    client = Client.objects.filter(user=user).first()
    if not client:
        return []
    from .fidelite import RECOMPENSES, solde_points
    nb_resa = Reservation.objects.filter(client=client).count()
    return [
        ('telephone', 5, lambda: not user.telephone_verifie),
        ('profil_photo', 10, lambda: not user.photo_profil),
        ('adresse', 10, lambda: not (user.adresse or '').strip()),
        ('fidelite', 7, lambda: solde_points(client) >= min(r['cout'] for r in RECOMPENSES)),
        ('premiere_reservation', 10, lambda: nb_resa == 0 and _anciennete(user) > timedelta(days=1)),
        ('devis_photos', 21, lambda: not DemandeDevis.objects.filter(client=client).exists() and _anciennete(user) > timedelta(days=3)),
        ('devenir_livreur', 30, lambda: _anciennete(user) > timedelta(days=5) and not _a_livreur(user)),
        ('ouvrir_boutique', 45, lambda: _anciennete(user) > timedelta(days=10) and not _a_boutique(user)),
    ]


def _regles_prestataire(user):
    prest = Prestataire.objects.filter(user=user).first()
    if not prest:
        return []
    categories = Service.objects.filter(prestataire=prest).values_list('categorie_id', flat=True)
    return [
        ('prest_service', 3, lambda: not Service.objects.filter(prestataire=prest).exists()),
        ('prest_atelier', 5, lambda: not Atelier.objects.filter(prestataire=prest).exists()),
        ('telephone', 5, lambda: not user.telephone_verifie),
        ('prest_photo', 10, lambda: not prest.photo and not user.photo_profil),
        ('prest_kyc', 14, lambda: prest.statut_verification != 'verifie'),
        ('prest_devis', 3, lambda: DemandeDevis.objects.filter(statut='ouverte', categorie_id__in=categories,
                                                               expire_le__gt=timezone.now()).exists()),
        ('vendre_outils', 45, lambda: _anciennete(user) > timedelta(days=7) and not _a_boutique(user)),
        ('devenir_livreur', 60, lambda: _anciennete(user) > timedelta(days=14) and not _a_livreur(user)),
    ]


def _a_livreur(user):
    from commerce.models import Livreur
    return Livreur.objects.filter(compte=user).exists()


def _a_boutique(user):
    from commerce.models import Boutique
    return Boutique.objects.filter(proprietaire=user).exists()


def verifier_relances(user, forcer=False):
    """Envoie au plus un rappel à cette personne. Renvoie le code envoyé ou None."""
    from .utils_notifications import create_notification
    if not user.is_active or user.is_staff:
        return None
    cle = f'relances_verifiees:{user.pk}'
    if not forcer and cache.get(cle):
        return None
    cache.set(cle, 1, INTERVALLE_VERIFICATION)

    maintenant = timezone.now()
    derniers = dict(Relance.objects.filter(user=user).values_list('code', 'envoyee_le'))
    if derniers and max(derniers.values()) > maintenant - timedelta(days=JOURS_ENTRE_RAPPELS):
        return None

    regles = _regles_prestataire(user) if user.type_compte == 'prestataire' else _regles_client(user)
    candidats = []
    for rang, (code, delai, condition) in enumerate(regles):
        dernier = derniers.get(code)
        if dernier and dernier > maintenant - timedelta(days=delai):
            continue
        try:
            applicable = condition()
        except Exception:  # une règle défaillante ne bloque pas les autres
            continue
        if applicable:
            candidats.append((dernier is not None, dernier or maintenant, rang, code))
    if not candidats:
        return None
    # Variété : d'abord les rappels jamais envoyés (par importance), puis le plus ancien
    code = min(candidats)[3]
    Relance.objects.update_or_create(user=user, code=code, defaults={'envoyee_le': maintenant})
    create_notification(user, MESSAGES[code], 'systeme')
    return code
