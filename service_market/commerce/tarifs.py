"""Distances et tarifs de livraison (calculés côté serveur uniquement)."""
from math import asin, cos, radians, sin, sqrt

PRIX_BASE = 300          # FCFA
PRIX_PAR_KM = 150        # FCFA
PRIX_MINIMUM = 500       # FCFA
DISTANCE_MAX_KM = 40     # au-delà, pas de course en zémidjan


def distance_km(lat1, lng1, lat2, lng2):
    """Distance à vol d'oiseau (formule de haversine), en km."""
    lat1, lng1, lat2, lng2 = map(lambda v: radians(float(v)), (lat1, lng1, lat2, lng2))
    a = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(a))


def prix_course(km):
    """Base + prix au km (route ≈ 1,3 × vol d'oiseau), arrondi aux 50 FCFA supérieurs."""
    brut = PRIX_BASE + PRIX_PAR_KM * float(km) * 1.3
    return max(PRIX_MINIMUM, int(-(-brut // 50) * 50))


def coordonnees_valides(lat, lng):
    try:
        lat, lng = float(lat), float(lng)
    except (TypeError, ValueError):
        return False
    return -90 <= lat <= 90 and -180 <= lng <= 180
