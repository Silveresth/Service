# service/views.py
# Facade file importing from modularized views in views_split

from .views_split import *
from .views_split.helpers import (
    expirer_abonnement_si_necessaire,
    expirer_abonnement_client_si_necessaire,
    get_souscription_valide,
    enregistrer_paiement_abonnement,
    liberer_fonds_escrow,
    LoginRateThrottle,
    ChatbotRateThrottle
)
