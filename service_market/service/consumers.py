import json
import logging
import asyncio
import re
logger = logging.getLogger(__name__)

# ── Masquage des numéros de téléphone ─────────────────────────────────────────
# Protège le modèle économique des 500 FCFA en empêchant l'échange direct
# de coordonnées dans le chat avant paiement de la prestation.
_PHONE_PATTERN = re.compile(
    r'(?:'
    r'(?:\+|00)\d{7,15}'           # E.164 international : +228XXXXXXXX, 00228...
    r'|(?:(?:\d[\s\-\.]{0,2}){7,10}\d)'  # séquences de chiffres espacés (min 8 chiffres)
    r'|(?:[2-9]\d{7})'              # numéros togolais courts 8 chiffres
    r')',
    re.VERBOSE
)

def _mask_phones(text):
    """Remplace tous les numéros de téléphone du texte par [Numéro masqué]."""
    return _PHONE_PATTERN.sub('[Numéro masqué]', text)

CHANNEL_LAYER_TIMEOUT = 8  # secondes


from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.tokens import AccessToken
from django.core.exceptions import ObjectDoesNotExist
from .models import Compte, Reservation, Message, Notification


class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.room_name = self.scope['url_route']['kwargs']['reservation_id']
        self.room_group_name = f"chat_{self.room_name}"
        self.user = await self.get_user_from_token()

        if isinstance(self.user, AnonymousUser):
            logger.warning(f"[ChatConsumer] Connexion refusée — token invalide (reservation_id={self.room_name})")
            await self.close()
            return

        # Vérifier que l'utilisateur est le client ou le prestataire de cette réservation
        if not await self.can_access_chat(self.room_name):
            logger.warning(f"[ChatConsumer] Connexion refusée — accès interdit pour {self.user.username} (reservation_id={self.room_name})")
            await self.close()
            return

        # Si Redis (channel layer) est injoignable/lent, group_add peut rester
        # bloqué indéfiniment et le navigateur reste coincé sur "Connexion en
        # cours..." pendant plusieurs minutes. On borne l'attente pour échouer
        # vite et proprement (le frontend retentera automatiquement).
        try:
            await asyncio.wait_for(
                self.channel_layer.group_add(self.room_group_name, self.channel_name),
                timeout=CHANNEL_LAYER_TIMEOUT,
            )
        except (asyncio.TimeoutError, Exception) as e:
            logger.error(f"[ChatConsumer] group_add a échoué/expiré (channel layer indisponible ?) : {e}")
            await self.close(code=1011)
            return

        await self.accept()
        logger.info(f"[ChatConsumer] {self.user.username} connecté au chat {self.room_group_name}")

        # Mark messages as read and broadcast read receipt
        await self.mark_messages_as_read(self.room_name, self.user.id)
        try:
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'chat_read_receipt',
                    'reader_id': self.user.id,
                }
            )
        except Exception as e:
            logger.error(f"[ChatConsumer] Error broadcasting connection read receipt: {e}")

    async def disconnect(self, close_code):
        try:
            await asyncio.wait_for(
                self.channel_layer.group_discard(self.room_group_name, self.channel_name),
                timeout=CHANNEL_LAYER_TIMEOUT,
            )
        except (asyncio.TimeoutError, Exception) as e:
            logger.error(f"[ChatConsumer] group_discard a échoué/expiré : {e}")

    async def receive(self, text_data=None, bytes_data=None):
        # Trame invalide (non JSON, binaire, trop grosse) : ignorée au lieu de fermer la connexion
        if not text_data or len(text_data) > 20000:
            return
        try:
            data = json.loads(text_data)
        except ValueError:
            return
        if not isinstance(data, dict):
            return
        event_type = data.get('type')

        # ── Typing Indicator ──
        if event_type == 'typing':
            typing_status = data.get('typing', False)
            try:
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'chat_typing',
                        'sender': self.user.username,
                        'sender_id': self.user.id,
                        'typing': typing_status,
                    }
                )
            except Exception as e:
                logger.error(f"[ChatConsumer] Error broadcasting typing status: {e}")
            return

        # ── Read Receipt ──
        if event_type == 'read_receipt':
            await self.mark_messages_as_read(self.room_name, self.user.id)
            try:
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'chat_read_receipt',
                        'reader_id': self.user.id,
                    }
                )
            except Exception as e:
                logger.error(f"[ChatConsumer] Error broadcasting read receipt: {e}")
            return

        # ── Normal Message ──
        raw_message = str(data.get('message') or '')[:4000]
        client_ref = data.get('client_ref')  # id temporaire côté front pour accuser réception
        reply_to_id = data.get('reply_to')

        if not raw_message.strip():
            return

        # ── Masquer les numéros de téléphone avant tout traitement ─────────
        message = _mask_phones(raw_message)

        # Vérifier si le chat est actif (uniquement en statut confirme) pour envoyer un message
        refus = await self.refus_envoi(self.room_name)
        if refus:
            logger.warning(f"[ChatConsumer] Envoi refusé — réservation {self.room_name} : {refus}")
            await self.send(text_data=json.dumps({
                'type': 'send_error',
                'client_ref': client_ref,
                'error': refus,
            }))
            return

        # Sauvegarder le message en base et notifier le destinataire
        msg, recipient_id, reponse_a = await self.save_message_and_notify(
            self.room_name, self.user.id, message, reply_to_id)

        if not msg:
            await self.send(text_data=json.dumps({
                'type': 'send_error',
                'client_ref': client_ref,
                'error': "Le message n'a pas pu être enregistré, réessayez.",
            }))
            return

        timestamp = msg.date_envoi.isoformat()
        try:
            # Diffuser à tous les membres du groupe du chat (pour affichage instantané)
            await asyncio.wait_for(
                self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'chat_message',
                        'id': msg.id,
                        'message': message,
                        'sender': self.user.username,
                        'sender_id': self.user.id,
                        'timestamp': timestamp,
                        'client_ref': client_ref,
                        'image_url': None,
                        'lu': msg.lu,
                        'reponse_a': reponse_a,
                    }
                ),
                timeout=CHANNEL_LAYER_TIMEOUT,
            )

            # Envoyer une notification WebSocket en temps réel au destinataire via son groupe personnel
            await asyncio.wait_for(
                self.channel_layer.group_send(
                    f"user_{recipient_id}",
                    {
                        'type': 'notification',
                        'message': f"Nouveau message de {self.user.username} pour '{msg.reservation.service.nom}'",
                        'notif_type': 'chat',
                        'level': 'info',
                        'created_at': timestamp,
                    }
                ),
                timeout=CHANNEL_LAYER_TIMEOUT,
            )
        except (asyncio.TimeoutError, Exception) as e:
            logger.error(f"[ChatConsumer] Diffusion du message {msg.id} échouée/expirée (channel layer) : {e}")
            await self.send(text_data=json.dumps({
                'type': 'send_error',
                'client_ref': client_ref,
                'error': "Message enregistré mais pas encore diffusé en direct (problème réseau temporaire).",
                'saved': True,
            }))

    async def chat_message(self, event):
        await self.send(text_data=json.dumps({
            'type': 'chat_message',
            'id': event.get('id'),
            'message': event['message'],
            'sender': event['sender'],
            'sender_id': event['sender_id'],
            'timestamp': event['timestamp'],
            'client_ref': event.get('client_ref'),
            'image_url': event.get('image_url'),
            'is_me': event['sender_id'] == self.user.id,
            'lu': event.get('lu', False),
            'audio_url': event.get('audio_url'),
            'reponse_a': event.get('reponse_a'),
        }))

    async def chat_message_deleted(self, event):
        await self.send(text_data=json.dumps({'type': 'message_deleted', 'id': event['id']}))

    async def chat_typing(self, event):
        await self.send(text_data=json.dumps({
            'type': 'typing',
            'sender': event['sender'],
            'sender_id': event['sender_id'],
            'typing': event['typing'],
        }))

    async def chat_read_receipt(self, event):
        await self.send(text_data=json.dumps({
            'type': 'read_receipt',
            'reader_id': event['reader_id'],
        }))

    async def reservation_status_update(self, event):
        await self.send(text_data=json.dumps({
            'type': 'reservation_status_update',
            'reservation_id': event['reservation_id'],
            'statut': event['statut'],
        }))

    @database_sync_to_async
    def mark_messages_as_read(self, reservation_id, reader_user_id):
        try:
            Message.objects.filter(
                reservation_id=reservation_id,
                lu=False
            ).exclude(sender_id=reader_user_id).update(lu=True)
        except Exception as e:
            logger.error(f"Error marking messages as read: {e}")

    @database_sync_to_async
    def get_user_from_token(self):
        # Même contrôle que les autres WebSockets (jeton valide + compte actif)
        return _utilisateur_depuis_jeton(self.scope)

    @database_sync_to_async
    def can_access_chat(self, reservation_id):
        try:
            reservation = Reservation.objects.select_related('client__user', 'service__prestataire__user').get(id=reservation_id)
            # Chat accessible sauf si annulé
            if reservation.statut == 'annulee':
                logger.warning(f"[ChatConsumer] Réservation {reservation_id} statut='{reservation.statut}' — chat refusé")
                return False
            # Les admins peuvent accéder au chat pour arbitrage des litiges
            if self.user.is_staff or self.user.is_superuser:
                return True
            is_client = reservation.client.user_id == self.user.id
            is_prestataire = reservation.service.prestataire.user_id == self.user.id
            if not (is_client or is_prestataire):
                logger.warning(f"[ChatConsumer] {self.user.username} n'est ni client ni prestataire de la réservation {reservation_id}")
            return is_client or is_prestataire
        except Reservation.DoesNotExist:
            logger.error(f"[ChatConsumer] Réservation {reservation_id} introuvable")
            return False

    @database_sync_to_async
    def refus_envoi(self, reservation_id):
        """Raison pour laquelle le message ne peut pas partir, ou None."""
        from .moderation import MESSAGE_BLOCAGE, reservation_bloquee
        reservation = (Reservation.objects.select_related('client', 'service__prestataire')
                       .filter(id=reservation_id).first())
        # L'envoi de messages est bloqué si la réservation est terminée ou annulée
        if not reservation or reservation.statut in ['annulee', 'terminee']:
            return "Le chat n'est disponible que pour les réservations confirmées."
        return MESSAGE_BLOCAGE if reservation_bloquee(reservation) else None

    @database_sync_to_async
    def save_message_and_notify(self, reservation_id, sender_id, content, reply_to_id=None):
        try:
            from django.db import transaction
            from .serializers import apercu_message
            with transaction.atomic():
                reservation = Reservation.objects.select_related('client__user', 'service__prestataire__user').get(id=reservation_id)
                sender = Compte.objects.get(id=sender_id)
                reply_to = None
                if reply_to_id and str(reply_to_id).isdigit():
                    reply_to = (Message.objects.select_related('sender')
                                .filter(pk=int(reply_to_id), reservation=reservation).first())
                msg = Message.objects.create(reservation=reservation, sender=sender, contenu=content, reply_to=reply_to)

                # Déterminer le destinataire
                if reservation.client.user_id == sender_id:
                    recipient = reservation.service.prestataire.user
                else:
                    recipient = reservation.client.user

                # Créer l'enregistrement de notification en base de données pour le destinataire
                Notification.objects.create(
                    user=recipient,
                    type='chat',
                    message=f"Nouveau message de {sender.username} pour '{reservation.service.nom}'"
                )

                return msg, recipient.id, apercu_message(reply_to)
        except Exception as e:
            logger.error(f"Save message and notify failed (res {reservation_id}, sender {sender_id}): {e}")
            return None, None, None


APPEL_STATUTS_AUTORISES = ('en_attente_paiement', 'confirmee', 'en_cours', 'en_litige')
APPEL_TYPES_RELAYES = ('offer', 'answer', 'ice', 'hangup', 'refuse', 'ready')
APPEL_TAILLE_MAX = 20000  # une description SDP fait quelques Ko
APPEL_MESSAGES_MAX = 400  # messages de signalisation par connexion


class CallConsumer(AsyncWebsocketConsumer):
    """Signalisation WebRTC d'un appel audio interne entre le client et le
    prestataire d'une réservation. Le flux audio circule en pair-à-pair,
    chiffré (DTLS-SRTP) ; le serveur ne relaie que la négociation. Aucun
    numéro de téléphone n'est jamais échangé."""

    async def connect(self):
        self.reservation_id = self.scope['url_route']['kwargs']['reservation_id']
        self.group_name = f"call_{self.reservation_id}"
        self.user = await self.get_user_from_token()
        if isinstance(self.user, AnonymousUser) or not await self.peut_appeler():
            await self.close()
            return
        try:
            await asyncio.wait_for(self.channel_layer.group_add(self.group_name, self.channel_name),
                                   timeout=CHANNEL_LAYER_TIMEOUT)
        except (asyncio.TimeoutError, Exception):
            await self.close(code=1011)
            return
        await self.accept()
        # Prévient l'autre participant qu'un pair vient de rejoindre
        await self.channel_layer.group_send(self.group_name, {
            'type': 'call_relay', 'sender_channel': self.channel_name,
            'payload': {'type': 'peer_joined', 'user_id': self.user.id},
        })

    async def disconnect(self, close_code):
        if hasattr(self, 'group_name'):
            try:
                await self.channel_layer.group_send(self.group_name, {
                    'type': 'call_relay', 'sender_channel': self.channel_name,
                    'payload': {'type': 'peer_left'},
                })
                await self.channel_layer.group_discard(self.group_name, self.channel_name)
            except Exception:
                pass

    async def receive(self, text_data=None, bytes_data=None):
        if not text_data or len(text_data) > APPEL_TAILLE_MAX:
            return
        # Anti-inondation : une négociation WebRTC n'échange que quelques dizaines de messages
        self.nb_messages = getattr(self, 'nb_messages', 0) + 1
        if self.nb_messages > APPEL_MESSAGES_MAX:
            await self.close(code=4008)
            return
        try:
            data = json.loads(text_data)
        except ValueError:
            return
        if not isinstance(data, dict) or data.get('type') not in APPEL_TYPES_RELAYES:
            return
        payload = {'type': data['type']}
        if 'data' in data:
            if not isinstance(data['data'], dict):
                return
            payload['data'] = data['data']
        await self.channel_layer.group_send(self.group_name, {
            'type': 'call_relay', 'sender_channel': self.channel_name, 'payload': payload,
        })

    async def call_relay(self, event):
        # On ne renvoie jamais un message à son propre émetteur
        if event.get('sender_channel') == self.channel_name:
            return
        await self.send(text_data=json.dumps(event['payload']))

    @database_sync_to_async
    def peut_appeler(self):
        try:
            r = Reservation.objects.select_related('client__user', 'service__prestataire__user').get(id=self.reservation_id)
        except Reservation.DoesNotExist:
            return False
        partie = self.user.id in (r.client.user_id, r.service.prestataire.user_id)
        from .moderation import reservation_bloquee
        return partie and r.statut in APPEL_STATUTS_AUTORISES and not reservation_bloquee(r)

    @database_sync_to_async
    def get_user_from_token(self):
        return _utilisateur_depuis_jeton(self.scope)


def _utilisateur_depuis_jeton(scope):
    """Compte de la connexion WebSocket. Méthode normale : ?ticket=… (ticket signé, valable 60 s,
    à usage unique, obtenu par /api/comptes/ticket-ws/) : le jeton de connexion n'apparaît jamais
    dans les URL ni les journaux. ?token=<JWT> reste accepté pour les anciennes versions de l'app."""
    try:
        from urllib.parse import parse_qs
        params = parse_qs(scope.get('query_string', b'').decode())
        ticket = params.get('ticket', [None])[0]
        if ticket:
            from .tickets_ws import compte_du_ticket
            reservation_id = (scope.get('url_route') or {}).get('kwargs', {}).get('reservation_id')
            pk = compte_du_ticket(ticket, reservation_id if '/ws/call/' in scope.get('path', '') else None)
            return Compte.objects.get(id=pk, is_active=True) if pk else AnonymousUser()
        token = params.get('token', [None])[0]
        if token:
            return Compte.objects.get(id=AccessToken(token)['user_id'], is_active=True)
    except Exception:
        pass
    return AnonymousUser()


class NotificationConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.user = await self.get_user_from_token()
        if isinstance(self.user, AnonymousUser):
            await self.close()
            return

        self.user_group_name = f"user_{self.user.id}"
        self.global_group_name = "all_users"
        try:
            await asyncio.wait_for(
                self.channel_layer.group_add(self.user_group_name, self.channel_name),
                timeout=CHANNEL_LAYER_TIMEOUT,
            )
            await asyncio.wait_for(
                self.channel_layer.group_add(self.global_group_name, self.channel_name),
                timeout=CHANNEL_LAYER_TIMEOUT,
            )
        except (asyncio.TimeoutError, Exception) as e:
            logger.error(f"[NotificationConsumer] group_add a échoué/expiré : {e}")
            await self.close(code=1011)
            return
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, 'user_group_name'):
            try:
                await asyncio.wait_for(
                    self.channel_layer.group_discard(self.user_group_name, self.channel_name),
                    timeout=CHANNEL_LAYER_TIMEOUT,
                )
            except (asyncio.TimeoutError, Exception) as e:
                logger.error(f"[NotificationConsumer] group_discard a échoué/expiré : {e}")
        if hasattr(self, 'global_group_name'):
            try:
                await asyncio.wait_for(
                    self.channel_layer.group_discard(self.global_group_name, self.channel_name),
                    timeout=CHANNEL_LAYER_TIMEOUT,
                )
            except Exception:
                pass

    async def receive(self, text_data):
        pass  # Le client n'envoie rien, il reçoit seulement

    async def notification(self, event):
        await self.send(text_data=json.dumps({
            'type': 'notification',
            'message': event.get('message', ''),
            'notif_type': event.get('notif_type', 'systeme'),
            'level': event.get('level', 'info'),
            'created_at': event.get('created_at'),
        }))

    async def app_update(self, event):
        await self.send(text_data=json.dumps({
            'type': 'app_update',
            'version': event.get('version', '1.0.0'),
            'message': event.get('message', ''),
            'apk_url': event.get('apk_url', '/download/service_market.apk'),
        }))

    async def reservation_status_update(self, event):
        await self.send(text_data=json.dumps({
            'type': 'reservation_status_update',
            'reservation_id': event['reservation_id'],
            'statut': event['statut'],
        }))

    async def incoming_call(self, event):
        """Appel entrant : l'app affiche l'écran de réponse."""
        await self.send(text_data=json.dumps({
            'type': 'incoming_call',
            'reservation_id': event['reservation_id'],
            'caller_name': event.get('caller_name', ''),
            'service_nom': event.get('service_nom', ''),
        }))

    @database_sync_to_async
    def get_user_from_token(self):
        return _utilisateur_depuis_jeton(self.scope)
