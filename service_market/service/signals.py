from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Reservation
from .utils_notifications import create_notification
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
import logging

logger = logging.getLogger(__name__)

@receiver(post_save, sender=Reservation)
def notify_new_reservation(sender, instance, created, **kwargs):
    if created:
        # Notifier le prestataire
        prestataire_user = instance.service.prestataire.user
        client_username = instance.client.user.username
        service_nom = instance.service.nom
        
        message = f"Nouvelle réservation de '{service_nom}' par {client_username}. Confirmez-la dans vos réservations."
        create_notification(prestataire_user, message, 'reservation')

@receiver(post_save, sender=Reservation)
def broadcast_reservation_update(sender, instance, created, **kwargs):
    channel_layer = get_channel_layer()
    if channel_layer:
        try:
            # 1. Diffuser la mise à jour au groupe de chat de la réservation
            async_to_sync(channel_layer.group_send)(
                f"chat_{instance.id}",
                {
                    "type": "reservation_status_update",
                    "reservation_id": instance.id,
                    "statut": instance.statut,
                }
            )
            # 2. Diffuser au canal global du client
            async_to_sync(channel_layer.group_send)(
                f"user_{instance.client.user.id}",
                {
                    "type": "reservation_status_update",
                    "reservation_id": instance.id,
                    "statut": instance.statut,
                }
            )
            # 3. Diffuser au canal global du prestataire
            async_to_sync(channel_layer.group_send)(
                f"user_{instance.service.prestataire.user.id}",
                {
                    "type": "reservation_status_update",
                    "reservation_id": instance.id,
                    "statut": instance.statut,
                }
            )
        except Exception as e:
            logger.error(f"Failed to broadcast reservation status update: {e}")
