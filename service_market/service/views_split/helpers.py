from rest_framework.throttling import ScopedRateThrottle
from django.utils import timezone
from django.db.models import Q
import logging
logger = logging.getLogger(__name__)

from ..models import Compte, Client, Prestataire, Service, Reservation, Paiement, Evaluation, Categorie, Atelier, Message, Notification, DemandeRetrait, FCMDevice
from .. import offres


def expirer_abonnement_si_necessaire(prestataire):
    """Formule du compte du prestataire remise à jour (une formule échue repasse en Essentiel)."""
    offres.formule_active(prestataire.user)
    return prestataire


class LoginRateThrottle(ScopedRateThrottle):
    """Throttle dédié à login/register/google : scope='login' (voir settings.DEFAULT_THROTTLE_RATES)."""
    scope = 'login'

    def allow_request(self, request, view):
        view.throttle_scope = self.scope
        return super().allow_request(request, view)


class PaiementRateThrottle(ScopedRateThrottle):
    """Limite les initiations de paiement (anti-abus / anti-spam de demandes USSD)."""
    scope = 'paiement'

    def allow_request(self, request, view):
        view.throttle_scope = self.scope
        return super().allow_request(request, view)


class AppelRateThrottle(ScopedRateThrottle):
    """Limite les démarrages d'appel (anti-harcèlement / spam de sonneries)."""
    scope = 'appel'

    def allow_request(self, request, view):
        view.throttle_scope = self.scope
        return super().allow_request(request, view)


class OtpRateThrottle(ScopedRateThrottle):
    """Limite l'envoi et la saisie des codes à usage unique (anti force brute / spam SMS)."""
    scope = 'otp'

    def allow_request(self, request, view):
        view.throttle_scope = self.scope
        return super().allow_request(request, view)


class SignalementRateThrottle(ScopedRateThrottle):
    """Limite les signalements (chacun alerte l'administration)."""
    scope = 'signalement'

    def allow_request(self, request, view):
        view.throttle_scope = self.scope
        return super().allow_request(request, view)


class ChatbotRateThrottle(ScopedRateThrottle):
    """Throttle dédié au chatbot IA : scope='chatbot' (appel API externe payant)."""
    scope = 'chatbot'

    def allow_request(self, request, view):
        view.throttle_scope = self.scope
        return super().allow_request(request, view)

# ── Auth ─────────────────────────────────────────────────────────

def taux_commission(prestataire):
    """Commission de la plateforme sur une prestation, selon la formule du compte (offres.py)."""
    return offres.taux_services(prestataire.user)


def liberer_fonds_escrow(reservation):
    """Fin de prestation : verse la part de l'artisan sur son portefeuille (paiement Mobile Money
    en séquestre) ou prélève la commission sur son portefeuille (paiement en espèces)."""
    from django.db import transaction

    try:
        prestataire = Prestataire.objects.select_related('user').get(id=reservation.service.prestataire_id)
        compte = prestataire.user
        prix = float(reservation.montant)
        frais = round(prix * taux_commission(prestataire), 2)
        montant_prestataire = round(prix - frais, 2)

        moyen = str(reservation.moyen_paiement).lower()
        is_cash = moyen in ['cash', 'espèces', 'espece', 'especes']

        if is_cash:
            # Le client a payé l'artisan en main propre : la commission est prise sur son portefeuille
            with transaction.atomic():
                paiement, created = Paiement.objects.get_or_create(
                    reservation=reservation,
                    defaults={'methode': 'cash', 'montant_total': prix, 'montant_prestataire': montant_prestataire,
                              'montant_frais': frais, 'statut': 'confirme', 'fonds_liberes': True},
                )
                if created or not paiement.fonds_liberes:
                    paiement.methode = 'cash'
                    paiement.montant_total = prix
                    paiement.montant_prestataire = montant_prestataire
                    paiement.montant_frais = frais
                    paiement.statut = 'confirme'
                    paiement.fonds_liberes = True
                    paiement.save()
                    offres.prelever_commission(compte, frais)
                    reservation.paiement = paiement
                    reservation.save(update_fields=['paiement'])
                    logger.info(f"Paiement espèces : commission {frais} FCFA pour résa #{reservation.id}")
        else:
            # Séquestre Mobile Money : l'argent est libéré vers le portefeuille de l'artisan
            paiement = reservation.paiement
            if paiement and paiement.statut == 'confirme' and not paiement.fonds_liberes:
                with transaction.atomic():
                    paiement = Paiement.objects.select_for_update().get(pk=paiement.pk)
                    if not paiement.fonds_liberes:
                        paiement.montant_frais = frais
                        paiement.montant_prestataire = montant_prestataire
                        paiement.fonds_liberes = True
                        paiement.save()
                        offres.crediter(compte, montant_prestataire)
                        offres.crediter_plateforme(frais)
                        logger.info(f"Séquestre libéré : {montant_prestataire} FCFA pour {compte.username} (résa #{reservation.id})")
    except Exception as e:
        logger.error(f"Erreur lors de la libération des fonds pour la réservation {reservation.id} : {e}", exc_info=True)


# ── Reservation ──────────────────────────────────────────────────
