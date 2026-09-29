"""Vérification d'identité (prestataires et livreurs).

Selfie « vivant » : le serveur impose un geste tiré au hasard (valable 15 minutes),
à faire sur le selfie pris avec la caméra avant du téléphone. L'administrateur compare
le visage avec la pièce d'identité et vérifie que le geste demandé est bien fait :
une photo récupérée ailleurs ne peut pas contenir ce geste précis.
"""
import secrets

from django.core.cache import cache

DUREE_DEFI = 15 * 60  # secondes

GESTES = [
    'levez {n} doigts de la main libre',
    'posez un doigt sur votre nez',
    'posez la main libre sur votre tête',
    'faites un pouce levé avec la main libre',
    'couvrez un œil avec la main libre',
]


def nouveau_defi(user):
    """Tire et mémorise un défi pour ce compte ; renvoie son texte."""
    geste = secrets.choice(GESTES).format(n=secrets.randbelow(4) + 2)
    texte = f"Tenez votre pièce d'identité à côté de votre visage et {geste}."
    cache.set(f'kyc_defi:{user.pk}', texte, DUREE_DEFI)
    return texte


def defi_en_cours(user):
    """Défi demandé à ce compte (None s'il a expiré ou n'a jamais été demandé)."""
    return cache.get(f'kyc_defi:{user.pk}')


def consommer_defi(user):
    texte = defi_en_cours(user)
    cache.delete(f'kyc_defi:{user.pk}')
    return texte
