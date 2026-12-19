"""Blocage d'un utilisateur et signalement d'un contenu (message, avis, boutique, profil, réponse de l'assistant)."""
from django.db import transaction
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from ..models import Blocage, Compte, Evaluation, Message, SignalementContenu
from ..moderation import peut_viser
from ..serializers import BlocageSerializer, SignalementContenuSerializer
from ..utils_notifications import notifier_admins
from .helpers import SignalementRateThrottle


def _entier(valeur):
    texte = str(valeur or '')
    return int(texte) if texte.isdecimal() and len(texte) < 18 else None


class BlocageViewSet(viewsets.ViewSet):
    """GET : comptes que j'ai bloqués. POST {compte} : bloquer. DELETE /<compte>/ : débloquer."""
    permission_classes = [permissions.IsAuthenticated]

    def list(self, request):
        blocages = Blocage.objects.filter(auteur=request.user).select_related('bloque')
        return Response(BlocageSerializer(blocages, many=True, context={'request': request}).data)

    def create(self, request):
        compte = Compte.objects.filter(pk=_entier(request.data.get('compte'))).first()
        if compte and compte.pk == request.user.pk:
            return Response({'error': 'Vous ne pouvez pas vous bloquer vous-même.'}, status=400)
        if not compte or not peut_viser(request.user, compte):
            return Response({'error': 'Utilisateur introuvable.'}, status=404)
        blocage, cree = Blocage.objects.get_or_create(auteur=request.user, bloque=compte)
        return Response(BlocageSerializer(blocage, context={'request': request}).data, status=201 if cree else 200)

    def destroy(self, request, pk=None):
        Blocage.objects.filter(auteur=request.user, bloque_id=_entier(pk)).delete()
        return Response(status=204)


class SignalementContenuViewSet(viewsets.ReadOnlyModelViewSet):
    """Envoi ouvert à tous les comptes ; lecture et traitement réservés à l'administration."""
    serializer_class = SignalementContenuSerializer
    queryset = SignalementContenu.objects.select_related('auteur', 'vise')

    def get_permissions(self):
        return [permissions.IsAuthenticated() if self.action == 'create' else permissions.IsAdminUser()]

    def get_throttles(self):
        return [SignalementRateThrottle()] if self.action == 'create' else super().get_throttles()

    def _contenu(self, user, genre, reference):
        """(compte visé, texte signalé) lus en base, ou None si le contenu est inaccessible à `user`."""
        if genre == 'message':
            m = (Message.objects.select_related('sender', 'reservation__client', 'reservation__service__prestataire')
                 .filter(pk=reference).first())
            if not m or user.pk not in (m.reservation.client.user_id, m.reservation.service.prestataire.user_id):
                return None
            media = m.image or m.audio
            return m.sender, m.contenu or (media.url if media else '')
        if genre == 'avis':
            avis = Evaluation.objects.filter(pk=reference).first()
            resa = avis and avis.reservation.select_related('client__user').first()
            return (resa.client.user, avis.commentaire) if resa else None
        if genre == 'boutique':
            from commerce.models import Boutique
            b = Boutique.objects.select_related('proprietaire').filter(pk=reference).first()
            return (b.proprietaire, f'{b.nom}\n{b.description}'.strip()) if b else None
        compte = Compte.objects.filter(pk=reference).first()
        return (compte, '') if compte and (compte == user or peut_viser(user, compte)) else None

    def create(self, request):
        genre = str(request.data.get('type') or '')
        motif = str(request.data.get('motif') or '').strip()[:100]
        if genre not in dict(SignalementContenu.TYPES):
            return Response({'error': 'Type de signalement inconnu.'}, status=400)
        if not motif:
            return Response({'error': 'Choisissez un motif.'}, status=400)

        if genre == 'assistant':
            reference, vise = None, None
            extrait = str(request.data.get('extrait') or '').strip()
            if not extrait:
                return Response({'error': 'Réponse à signaler manquante.'}, status=400)
        else:
            reference = _entier(request.data.get('reference'))
            contenu = self._contenu(request.user, genre, reference) if reference else None
            if not contenu:
                return Response({'error': 'Contenu introuvable.'}, status=404)
            vise, extrait = contenu
            if vise.pk == request.user.pk:
                return Response({'error': 'Vous ne pouvez pas signaler votre propre contenu.'}, status=400)
            deja = SignalementContenu.objects.filter(auteur=request.user, type=genre, reference=reference,
                                                     traite=False).first()
            if deja:
                return Response({'id': deja.pk})

        signalement = SignalementContenu.objects.create(
            auteur=request.user, vise=vise, type=genre, reference=reference, motif=motif,
            extrait=extrait[:4000], details=str(request.data.get('details') or '').strip()[:1000])
        cible = f' de {vise.username}' if vise else ''
        transaction.on_commit(lambda: notifier_admins(
            f"SIGNALEMENT : {signalement.get_type_display()}{cible} signalé par {request.user.username} "
            f"(Motif : {motif}).", 'systeme'))
        return Response({'id': signalement.pk}, status=201)

    @action(detail=True, methods=['post'])
    def traiter(self, request, pk=None):
        signalement = self.get_object()
        signalement.traite = True
        signalement.save(update_fields=['traite'])
        return Response(self.get_serializer(signalement).data)
