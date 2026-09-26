from rest_framework.throttling import ScopedRateThrottle
from django.utils import timezone
from django.db.models import Q
import logging
logger = logging.getLogger(__name__)

from ..models import Compte, Client, Prestataire, Service, Reservation, Paiement, Evaluation, Categorie, Atelier, Message, Notification, DemandeRetrait, AbonnementSouscription, FCMDevice
def expirer_abonnement_si_necessaire(prestataire):
    """Vérifie si le plan actuellement ACTIF du prestataire (Pro/Prestige) a
    dépassé sa date d'expiration, et si oui le repasse à Gratuit.

    Nettoie aussi les souscriptions payées (AbonnementSouscription) qui ont
    expiré : chaque forfait payant (Pro, Prestige) est mémorisé séparément,
    donc l'expiration de l'un n'affecte jamais l'autre — un prestataire peut
    avoir Pro ET Prestige payés en même temps et basculer librement entre eux.
    À appeler avant toute lecture/décision basée sur l'abonnement."""
    from django.utils import timezone

    champs_modifies = []

    if (
        prestataire.type_abonnement in ['pro', 'prestige']
        and prestataire.date_expiration_abonnement
        and prestataire.date_expiration_abonnement < timezone.now()
    ):
        prestataire.type_abonnement = 'gratuit'
        prestataire.date_expiration_abonnement = None
        champs_modifies += ['type_abonnement', 'date_expiration_abonnement']

    if champs_modifies:
        prestataire.save(update_fields=champs_modifies)

    prestataire.souscriptions_abonnement.filter(date_expiration__lt=timezone.now()).delete()

    return prestataire


def expirer_abonnement_client_si_necessaire(client):
    """Vérifie si le plan actuellement ACTIF du client (Drive) a
    dépassé sa date d'expiration, et si oui le repasse à Gratuit."""
    from django.utils import timezone
    if (
        client.type_abonnement == 'drive'
        and client.date_expiration_abonnement
        and client.date_expiration_abonnement < timezone.now()
    ):
        client.type_abonnement = 'gratuit'
        client.date_expiration_abonnement = None
        client.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])
    return client


def get_souscription_valide(prestataire, plan):
    """Retourne la souscription payée encore valide (non expirée) du
    prestataire pour CE plan précis, ou None si elle n'existe pas / a
    expiré. Utilisé pour permettre une réactivation gratuite d'un forfait
    déjà payé, indépendamment des autres forfaits éventuellement possédés."""
    from django.utils import timezone
    try:
        sub = prestataire.souscriptions_abonnement.get(type_abonnement=plan)
    except AbonnementSouscription.DoesNotExist:
        return None
    if sub.date_expiration and sub.date_expiration > timezone.now():
        return sub
    return None


def enregistrer_paiement_abonnement(prestataire, plan, expiration):
    """Active un plan payant (Pro/Prestige) pour le prestataire et mémorise
    ce paiement UNIQUEMENT pour ce plan, sans jamais effacer la souscription
    d'un autre plan déjà payé (contrairement à l'ancien système à slot
    unique)."""
    AbonnementSouscription.objects.update_or_create(
        prestataire=prestataire,
        type_abonnement=plan,
        defaults={'date_expiration': expiration},
    )
    prestataire.type_abonnement = plan
    prestataire.date_expiration_abonnement = expiration
    prestataire.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])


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


class ChatbotRateThrottle(ScopedRateThrottle):
    """Throttle dédié au chatbot IA : scope='chatbot' (appel API externe payant)."""
    scope = 'chatbot'

    def allow_request(self, request, view):
        view.throttle_scope = self.scope
        return super().allow_request(request, view)

# ── Auth ─────────────────────────────────────────────────────────

def taux_commission(prestataire):
    """Commission de la plateforme selon le forfait : Gratuit 10 %, Pro 3 %, Prestige 0 %."""
    return {'pro': 0.03, 'prestige': 0.0}.get(getattr(prestataire, 'type_abonnement', ''), 0.10)


def liberer_fonds_escrow(reservation):
    """Crédite le solde du prestataire (si paiement Mobile) ou déduit la commission de son solde virtuel (si paiement en Espèces)."""
    from django.db import transaction
    from django.db.models import F
    from ..models import Prestataire, Paiement
    
    try:
        # Determine prestataire commission rate based on subscription (Standard/Gratuit: 10%, Pro: 3%, Prestige: 0%)
        prestataire = Prestataire.objects.get(id=reservation.service.prestataire_id)
        from ..views import expirer_abonnement_si_necessaire
        prestataire = expirer_abonnement_si_necessaire(prestataire)
        plan = prestataire.type_abonnement
        
        commission_rate = 0.10  # standard/gratuit
        if plan == 'pro':
            commission_rate = 0.03
        elif plan == 'prestige':
            commission_rate = 0.00
            
        prix = float(reservation.montant)
        frais = round(prix * commission_rate, 2)
        montant_prestataire = round(prix - frais, 2)

        # --- Code promo fidélité : si appliqué, l'admin compense 10% du prix total ---
        # La réduction de 10% est prise du solde admin pour compléter ce que reçoit le prestataire
        promo_discount = 0.0
        if getattr(reservation, 'code_promo_applique', False):
            # Plafonnée à la commission : le code annule des frais, le prestataire
            # ne reçoit jamais plus que le montant payé par le client.
            promo_discount = min(round(prix * 0.10, 2), frais)
            # Le prestataire reçoit sa part normale + la ristourne de 10% financée par l'admin
            montant_prestataire = round(montant_prestataire + promo_discount, 2)

        moyen = str(reservation.moyen_paiement).lower()
        is_cash = moyen in ['cash', 'espèces', 'espece', 'especes', 'espèces']

        if is_cash:
            # For Cash payments: client pays the provider directly in cash.
            # Platform deducts the commission (frais) from the provider's virtual wallet.
            with transaction.atomic():
                prestataire = Prestataire.objects.select_for_update().get(id=prestataire.id)
                # Create a simulated payment object representing this cash transaction and commission deduction
                paiement, created = Paiement.objects.get_or_create(
                    reservation=reservation,
                    defaults={
                        'methode': 'cash',
                        'montant_total': prix,
                        'montant_prestataire': montant_prestataire,
                        'montant_frais': frais,
                        'statut': 'confirme',
                        'fonds_liberes': True
                    }
                )
                if not created:
                    paiement.methode = 'cash'
                    paiement.montant_total = prix
                    paiement.montant_prestataire = montant_prestataire
                    paiement.montant_frais = frais
                    paiement.statut = 'confirme'
                    paiement.fonds_liberes = True
                    paiement.save()
                if created or not paiement.fonds_liberes:
                    prestataire.solde = F('solde') - (frais - promo_discount)
                    prestataire.save()
                    # Crédit admin avec les frais nets (après éventuelle ristourne promo)
                    from ..models import Administrateur
                    admin_qs = Administrateur.objects.first()
                    if admin_qs:
                        net_admin = round(frais - promo_discount, 2)
                        Administrateur.objects.filter(pk=admin_qs.pk).update(solde=F('solde') + net_admin)
                    paiement.fonds_liberes = True
                    paiement.statut = 'confirme'
                    paiement.save()
                    reservation.paiement = paiement
                    reservation.save()
                    logger.info(f"Paiement Espèces complété: Commission {frais} FCFA (promo: {promo_discount}) pour résa #{reservation.id}")
        else:
            # Mobile Money Escrow logic
            paiement = reservation.paiement
            if paiement and paiement.statut == 'confirme' and not getattr(paiement, 'fonds_liberes', False):
                with transaction.atomic():
                    paiement = Paiement.objects.select_for_update().get(pk=paiement.pk)
                    if not paiement.fonds_liberes:
                        prestataire = Prestataire.objects.select_for_update().get(id=prestataire.id)
                        # Re-calculate correct provider share dynamically in case of rate updates
                        paiement.montant_frais = round(frais - promo_discount, 2)
                        paiement.montant_prestataire = montant_prestataire

                        prestataire.solde = F('solde') + montant_prestataire
                        prestataire.save()

                        # Crédit admin avec les frais nets (après éventuelle ristourne promo)
                        from ..models import Administrateur
                        admin_qs = Administrateur.objects.first()
                        if admin_qs:
                            net_admin = round(frais - promo_discount, 2)
                            Administrateur.objects.filter(pk=admin_qs.pk).update(solde=F('solde') + net_admin)
                        # Si code promo, débiter le solde admin de la ristourne versée au prestataire
                        if promo_discount > 0 and admin_qs:
                            Administrateur.objects.filter(pk=admin_qs.pk).update(solde=F('solde') - promo_discount)

                        paiement.fonds_liberes = True
                        paiement.save()
                        logger.info(f"Séquestre Mobile libéré : {montant_prestataire} FCFA versés au prestataire {prestataire.user.username} pour résa #{reservation.id}")
    except Exception as e:
        logger.error(f"Erreur lors de la libération des fonds pour la réservation {reservation.id} : {e}", exc_info=True)


# ── Reservation ──────────────────────────────────────────────────
