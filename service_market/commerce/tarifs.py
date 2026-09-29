"""Distances et tarifs des courses / livraisons (calculés côté serveur uniquement).

Tarif transparent, affiché au client AVANT la commande (prix total et détail) :
    prix = prise en charge + prix par km × distance routière, jamais sous le minimum,
    arrondi aux 50 FCFA supérieurs (plus petite pièce en circulation).
Distance routière estimée = distance à vol d'oiseau × 1,3 (détours des rues).

Repères (Lomé) : 2 km ≈ 600 F, 5 km ≈ 1 000 F, 10 km ≈ 1 600 F, 20 km ≈ 2 950 F.
Les montants se règlent dans les variables d'environnement (sans modifier le code) :
TARIF_PRISE_EN_CHARGE, TARIF_PAR_KM, TARIF_MINIMUM, TARIF_DISTANCE_MAX_KM.
"""
from math import asin, ceil, cos, radians, sin, sqrt

from django.conf import settings

COEF_ROUTE = 1.3


def _parametre(nom, defaut):
    return int(getattr(settings, nom, defaut))


def prise_en_charge():
    return _parametre('TARIF_PRISE_EN_CHARGE', 300)


def prix_par_km():
    return _parametre('TARIF_PAR_KM', 100)


def prix_minimum():
    return _parametre('TARIF_MINIMUM', 500)


def distance_max_km():
    return _parametre('TARIF_DISTANCE_MAX_KM', 40)


# Compatibilité avec le code existant
DISTANCE_MAX_KM = 40


def distance_km(lat1, lng1, lat2, lng2):
    """Distance à vol d'oiseau (formule de haversine), en km."""
    lat1, lng1, lat2, lng2 = map(lambda v: radians(float(v)), (lat1, lng1, lat2, lng2))
    a = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(a))


def detail_prix(km):
    """Détail affiché au client : distance routière, parts du prix et total."""
    route = round(float(km) * COEF_ROUTE, 1)
    brut = prise_en_charge() + prix_par_km() * route
    total = max(prix_minimum(), int(ceil(brut / 50) * 50))
    return {
        'distance_route_km': route,
        'prise_en_charge': prise_en_charge(),
        'prix_par_km': prix_par_km(),
        'prix_distance': int(round(prix_par_km() * route)),
        'minimum': prix_minimum(),
        'total': total,
    }


def prix_course(km):
    return detail_prix(km)['total']


def bareme():
    return {
        'prise_en_charge': prise_en_charge(),
        'prix_par_km': prix_par_km(),
        'minimum': prix_minimum(),
        'distance_max_km': distance_max_km(),
        'coef_route': COEF_ROUTE,
        'arrondi': 50,
    }


def coordonnees_valides(lat, lng):
    try:
        lat, lng = float(lat), float(lng)
    except (TypeError, ValueError):
        return False
    return -90 <= lat <= 90 and -180 <= lng <= 180
