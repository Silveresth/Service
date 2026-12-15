"""Signaux du domaine « service » : profils des comptes et diffusion temps réel des réservations."""
import logging

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import Administrateur, Client, Compte, Prestataire, Reservation, Service
from .utils_notifications import create_notification

logger = logging.getLogger(__name__)


# ── Comptes ─────────────────────────────────────────────────────────────────
@receiver(post_save, sender=Compte)
def creer_profil(sender, instance, created, update_fields=None, **kwargs):
    """Profil client / prestataire / administrateur du compte.

    Exécuté seulement quand il peut y avoir quelque chose à créer (création du compte,
    changement de mode client ↔ prestataire, passage administrateur) : auparavant, CHAQUE
    enregistrement d'un compte (photo, formule, solde…) coûtait une requête de plus."""
    if not created:
        if update_fields is not None and not ({'type_compte', 'is_staff'} & set(update_fields)):
            return
        if (instance.valeur_initiale('type_compte') == instance.type_compte
                and instance.valeur_initiale('is_staff') == instance.is_staff):
            return
    try:
        if instance.type_compte == 'client':
            Client.objects.get_or_create(user=instance)
        elif instance.type_compte == 'prestataire':
            Prestataire.objects.get_or_create(user=instance)
        if instance.is_staff:
            Administrateur.objects.get_or_create(user=instance)
    except Exception as e:  # ne bloque jamais l'enregistrement du compte
        logger.error(f"Profil du compte {instance.pk} non créé : {e}")


# ── Réservations ────────────────────────────────────────────────────────────
def ids_parties(reservation):
    """(id du compte client, id du compte prestataire) sans requête si les relations sont
    déjà chargées, sinon en UNE requête (au lieu de 2 à 4 chargements paresseux)."""
    if (Reservation.client.is_cached(reservation) and Reservation.service.is_cached(reservation)
            and Service.prestataire.is_cached(reservation.service)):
        return reservation.client.user_id, reservation.service.prestataire.user_id
    ligne = (Reservation.objects.filter(pk=reservation.pk)
             .values_list('client__user_id', 'service__prestataire__user_id').first())
    return ligne or (None, None)


@receiver(post_save, sender=Reservation)
def notifier_nouvelle_reservation(sender, instance, created, **kwargs):
    # Une réservation née d'un devis accepté (déjà au prix fixé) a sa propre notification
    if not created or instance.statut != 'en_attente':
        return
    ligne = (Reservation.objects.filter(pk=instance.pk)
             .values_list('service__prestataire__user_id', 'service__nom', 'client__user__username').first())
    if not ligne:
        return
    prestataire_user_id, service_nom, client_username = ligne
    prestataire_user = Compte.objects.filter(pk=prestataire_user_id).only('id', 'email', 'telephone',
                                                                          'first_name', 'username').first()
    if prestataire_user:
        create_notification(
            prestataire_user,
            f"Nouvelle réservation de '{service_nom}' par {client_username}. Confirmez-la dans vos réservations.",
            'reservation',
            titre="Nouvelle réservation !",
            donnees={'reservation_id': str(instance.pk), 'url': f'/prestataire/reservations/{instance.pk}'},
        )


@receiver(post_save, sender=Reservation)
def diffuser_statut_reservation(sender, instance, created, update_fields=None, **kwargs):
    """Statut diffusé en temps réel au chat de la réservation et aux deux parties.
    Inutile si le statut n'a pas pu changer (position en direct, évaluation…)."""
    if update_fields is not None and 'statut' not in update_fields:
        return
    channel_layer = get_channel_layer()
    if not channel_layer:
        return
    evenement = {"type": "reservation_status_update", "reservation_id": instance.id, "statut": instance.statut}
    try:
        client_id, prestataire_id = ids_parties(instance)
    except Exception as e:
        logger.error(f"Diffusion du statut de la réservation {instance.id} impossible : {e}")
        return
    groupes = [f"chat_{instance.id}"] + [f"user_{pk}" for pk in (client_id, prestataire_id) if pk]

    def diffuser():
        try:
            for groupe in groupes:
                async_to_sync(channel_layer.group_send)(groupe, evenement)
        except Exception as e:
            logger.error(f"Diffusion du statut de la réservation {instance.id} impossible : {e}")

    # Envoi APRÈS validation de la transaction (ex. confirmation de paiement) : sinon l'app,
    # prévenue trop tôt, rechargeait la réservation et lisait encore l'ancien statut.
    transaction.on_commit(diffuser)
