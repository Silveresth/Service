from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.db.models import F, Sum, Count, Avg, FloatField, ExpressionWrapper, Value, Q
from django.db.models.functions import Cast, Radians, Sin, Cos, ASin, Sqrt
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from math import radians, sin, cos, sqrt, atan2
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.permissions import IsAuthenticated
from decouple import config
import uuid
import json
import requests
from django.conf import settings
import logging
from ..utils import reference
logger = logging.getLogger(__name__)
from django.views.decorators.csrf import csrf_exempt
from django.shortcuts import get_object_or_404
from django.http import JsonResponse, HttpResponse
from django.utils import timezone

from ..models import Compte, Client, Prestataire, Service, Reservation, Paiement, Evaluation, Categorie, Atelier, Message, Notification, DemandeRetrait, FCMDevice, Signalement, Favori
from ..serializers import (
    CompteSerializer, CompteUpdateSerializer, RegisterClientSerializer, RegisterPrestataireSerializer,
    ServiceSerializer, ReservationSerializer, PaiementSerializer,
    EvaluationSerializer, CategorieSerializer, AtelierSerializer, PrestataireSerializer,
    MessageSerializer, NotificationSerializer, DemandeRetraitSerializer, SignalementSerializer, FavoriSerializer
)
from ..utils_notifications import create_notification, send_notification_ws, send_fcm_push
from .helpers import (
    expirer_abonnement_si_necessaire,
    liberer_fonds_escrow,
    LoginRateThrottle,
    ChatbotRateThrottle
)

class AdminViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAdminUser]

    @action(detail=False, methods=['get'])
    def stats(self, request):
        try:
            from django.db.models import Count, Avg, Sum, Q
            from django.db.models.functions import TruncMonth
            from datetime import date as _date

            # Totaux
            total_comptes = Compte.objects.count()
            total_services = Service.objects.count()
            total_reservations = Reservation.objects.count()
            total_prestataires = Prestataire.objects.count()
            total_litiges_actifs = Reservation.objects.filter(statut='en_litige').count()
            total_kyc_en_attente = Prestataire.objects.filter(statut_verification='en_cours').count()
            from commerce.models import Boutique, Commande, Livreur
            total_livreurs_en_attente = Livreur.objects.filter(statut='en_attente').count()
            total_boutiques = Boutique.objects.count()
            total_commandes = Commande.objects.count()

            # Derniers items (pour tableaux)
            services = ServiceSerializer(
                Service.objects.select_related('categorie').all()[:20],
                many=True
            ).data
            comptes = CompteSerializer(
                Compte.objects.order_by('-date_joined')[:20],
                many=True
            ).data

            # Données pour graphes (revenus mensuels + top services)
            now = timezone.now()
            today = _date.today()
            mois_fr = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc']

            # Revenus par mois (6 derniers mois) via paiements confirmés
            _raw = Paiement.objects.filter(
                statut='confirme'
            ).annotate(month=TruncMonth('date_paiement'))\
            .values('month')\
            .annotate(rev=Sum('montant_prestataire'))

            _map = {}
            for row in _raw:
                if row['month']:
                    _map[(row['month'].year, row['month'].month)] = float(row['rev'] or 0)

            revenue_monthly = []
            monthly_labels = []
            for i in range(5, -1, -1):
                d = today - (timezone.timedelta(days=i*30))  # fallback simple
            # fallback labels propre
            revenue_monthly = []
            monthly_labels = []
            # calcul glissant correct sans dateutil: 6 mois en arrière via itération
            y, m = today.year, today.month
            for k in range(5, -1, -1):
                # reculer de k mois
                yy = y
                mm = m - k
                while mm <= 0:
                    mm += 12
                    yy -= 1
                monthly_labels.append(mois_fr[mm-1])
                revenue_monthly.append(_map.get((yy, mm), 0.0))

            # Top services sur la même période (utilise montant paiements confirmés)
            # On récupère service par revenue via jointures Reservation->Paiement
            top_services_qs = Service.objects.annotate(
                revenue=Sum(
                    'reservations__paiement__montant_prestataire',
                    filter=Q(reservations__paiement__statut='confirme')
                ),
                nb=Count('reservations', filter=Q(reservations__paiement__statut='confirme'))
            ).order_by('-revenue')[:5]

            top_services = []
            for s in top_services_qs:
                top_services.append({
                    'nom': s.nom,
                    'revenue': float(s.revenue or 0),
                })

            return Response({
                'total_comptes':        total_comptes,
                'total_services':       total_services,
                'total_reservations':   total_reservations,
                'total_prestataires':   total_prestataires,
                'total_litiges_actifs': total_litiges_actifs,
                'total_kyc_en_attente': total_kyc_en_attente,
                'total_livreurs_en_attente': total_livreurs_en_attente,
                'total_boutiques': total_boutiques,
                'total_commandes': total_commandes,
                'services': services,
                'comptes': comptes,
                'revenue_monthly': revenue_monthly,
                'monthly_labels': monthly_labels,
                'top_services': top_services,
            })
        except Exception as e:
            logger.error(f"Admin stats error: {str(e)}")
            return Response({'error': 'Erreur stats'}, status=500)


    # ── Admin: Tous les services (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_services')
    def all_services(self, request):
        """Retourne TOUS les services (admin only)"""
        try:
            logger.info(f"Admin all_services called by user {request.user.username if request.user.is_authenticated else 'anonymous'}")
            qs = Service.objects.select_related('categorie').all()
            serializer = ServiceSerializer(qs, many=True, context={'request': request})
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error in admin all_services: {str(e)}", exc_info=True)
            return Response({'error': 'Erreur serveur'}, status=500)

    @action(detail=False, methods=['delete'], url_path='delete-service')
    def delete_service(self, request):
        """Supprimer un service (admin only)"""
        service_id = request.data.get('id') or request.query_params.get('id')
        try:
            service = Service.objects.get(pk=service_id)
            service.delete()
            return Response({'ok': True, 'message': 'Service supprimé'})
        except Service.DoesNotExist:
            return Response({'error': 'Service introuvable'}, status=404)
        except Exception as e:
            return Response({'error': 'Erreur interne. Consultez les journaux du serveur.'}, status=500)

    # ── Admin: Toutes les réservations (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_reservations')
    def all_reservations(self, request):
        """Retourne TOUTES les réservations (admin only)"""
        qs = Reservation.objects.select_related(
            'service__prestataire__user', 'client__user', 'paiement'
        ).prefetch_related('messages').all()
        return Response(ReservationSerializer(qs, many=True).data)

    @action(detail=True, methods=['patch'])
    def update_reservation(self, request, pk=None):
        """Modifier réservation (admin only)"""
        try:
            reservation = Reservation.objects.get(pk=pk)
            serializer = ReservationSerializer(reservation, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=400)
        except Reservation.DoesNotExist:
            return Response({'error': 'Réservation introuvable'}, status=404)

    @action(detail=False, methods=['delete'], url_path='delete-reservation')
    def delete_reservation(self, request):
        """Supprimer une réservation (admin only)"""
        reservation_id = request.data.get('id') or request.query_params.get('id')
        try:
            reservation = Reservation.objects.get(pk=reservation_id)
            reservation.delete()
            return Response({'ok': True, 'message': 'Réservation supprimée'})
        except Reservation.DoesNotExist:
            return Response({'error': 'Réservation introuvable'}, status=404)

    # ── Admin: Tous les ateliers (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_ateliers')
    def all_ateliers(self, request):
        """Retourne TOUS les ateliers (admin only, même inactifs)"""
        qs = Atelier.objects.select_related('prestataire__user').all()
        return Response(AtelierSerializer(qs, many=True).data)

    @action(detail=True, methods=['patch'])
    def update_atelier(self, request, pk=None):
        """Modifier atelier (admin only)"""
        try:
            atelier = Atelier.objects.get(pk=pk)
            serializer = AtelierSerializer(atelier, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=400)
        except Atelier.DoesNotExist:
            return Response({'error': 'Atelier introuvable'}, status=404)

    @action(detail=False, methods=['delete'], url_path='delete-atelier')
    def delete_atelier(self, request):
        """Supprimer un atelier (admin only)"""
        atelier_id = request.data.get('id') or request.query_params.get('id')
        try:
            atelier = Atelier.objects.get(pk=atelier_id)
            atelier.delete()
            return Response({'ok': True, 'message': 'Atelier supprimé'})
        except Atelier.DoesNotExist:
            return Response({'error': 'Atelier introuvable'}, status=404)

    # ── Admin: Toutes les évaluations (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_evaluations')
    def all_evaluations(self, request):
        """Retourne TOUTES les évaluations (admin only)"""
        evaluations = Evaluation.objects.prefetch_related(
            'reservation__service__prestataire__user',
            'reservation__client__user',
        ).all().order_by('-date_eval')
        serializer = EvaluationSerializer(evaluations, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='all_paiements')
    def all_paiements(self, request):
        """Retourne TOUS les paiements (admin only)"""
        from ..serializers import PaiementAdminSerializer
        paiements = Paiement.objects.select_related(
            'reservation',
            'reservation__service',
            'reservation__client__user',
            'reservation__service__prestataire__user',
        ).all().order_by('-date_paiement')
        serializer = PaiementAdminSerializer(paiements, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['delete'], url_path='delete-evaluation')
    def delete_evaluation(self, request):
        """Supprimer une évaluation (admin only)"""
        evaluation_id = request.data.get('id') or request.query_params.get('id')
        try:
            evaluation = Evaluation.objects.get(pk=evaluation_id)
            evaluation.delete()
            return Response({'ok': True, 'message': 'Évaluation supprimée'})
        except Evaluation.DoesNotExist:
            return Response({'error': 'Évaluation introuvable'}, status=404)

    # ── Admin: Toutes les catégories (CRUD complet) ─
    @action(detail=False, methods=['get'], url_path='all_categories')
    def all_categories(self, request):
        """Retourne TOUTES les catégories (admin only)"""
        qs = Categorie.objects.all()
        return Response(CategorieSerializer(qs, many=True).data)

    @action(detail=False, methods=['post'])
    def create_category(self, request):
        """Créer une catégorie (admin only)"""
        serializer = CategorieSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

    @action(detail=True, methods=['patch'])
    def update_category(self, request, pk=None):
        """Modifier une catégorie (admin only)"""
        try:
            categorie = Categorie.objects.get(pk=pk)
            serializer = CategorieSerializer(categorie, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=400)
        except Categorie.DoesNotExist:
            return Response({'error': 'Catégorie introuvable'}, status=404)

    @action(detail=True, methods=['delete'], url_path='delete-category')
    def delete_category(self, request, pk=None):
        """Supprimer une catégorie (admin only)"""
        try:
            categorie = Categorie.objects.get(pk=pk)
            categorie.delete()
            return Response({'ok': True, 'message': 'Catégorie supprimée'})
        except Categorie.DoesNotExist:
            return Response({'error': 'Catégorie introuvable'}, status=404)

    # ── Admin: Tous les comptes utilisateurs ─
    @action(detail=False, methods=['get'], url_path='all_comptes')
    def all_comptes(self, request):
        """Retourne TOUS les comptes (admin only)"""
        qs = Compte.objects.order_by('-date_joined').all()
        return Response(CompteSerializer(qs, many=True).data)


    @action(detail=False, methods=['delete'], url_path='delete-user')
    def delete_user(self, request):
        """Supprimer un compte utilisateur (admin only)"""
        user_id = request.data.get('id') or request.query_params.get('id')
        if not user_id:
            return Response({'error': 'ID utilisateur requis'}, status=400)
        try:
            compte = Compte.objects.get(pk=user_id)
            # Ne pas permettre la suppression d'un admin
            if compte.is_superuser or compte.is_staff:
                return Response({'error': 'Impossible de supprimer un compte administrateur'}, status=403)
            username = compte.username
            compte.delete()
            return Response({'ok': True, 'message': f'Compte "{username}" supprimé'})
        except Compte.DoesNotExist:
            return Response({'error': 'Compte introuvable'}, status=404)
        except Exception as e:
            return Response({'error': 'Erreur interne. Consultez les journaux du serveur.'}, status=500)

    @action(detail=False, methods=['get'], url_path='all_kyc')
    def all_kyc(self, request):
        """Retourne la liste des prestataires nécessitant une validation KYC (admin only)"""
        qs = Prestataire.objects.select_related('user').exclude(statut_verification='non_verifie')
        return Response(PrestataireSerializer(qs, many=True, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='valider-kyc')
    def valider_kyc(self, request, pk=None):
        """Approuve le dossier KYC d'un prestataire (admin only)"""
        try:
            prestataire = Prestataire.objects.get(pk=pk)
            if not (prestataire.document_identite and prestataire.document_identite_verso and prestataire.selfie):
                return Response({'error': "Dossier incomplet : recto, verso de la pièce d'identité et selfie requis."}, status=400)
            prestataire.statut_verification = 'verifie'
            prestataire.save()
            create_notification(
                prestataire.user,
                "Félicitations ! Vos documents KYC ont été vérifiés avec succès. Votre badge 'Artisan vérifié' est actif.",
                "systeme"
            )
            return Response({'ok': True, 'message': 'KYC validé', 'statut_verification': 'verifie'})
        except Prestataire.DoesNotExist:
            return Response({'error': 'Prestataire introuvable'}, status=404)

    @action(detail=True, methods=['post'], url_path='rejeter-kyc')
    def rejeter_kyc(self, request, pk=None):
        """Rejette le dossier KYC d'un prestataire (admin only)"""
        motif = request.data.get('motif', "Documents illisibles ou non valides.")
        try:
            prestataire = Prestataire.objects.get(pk=pk)
            prestataire.statut_verification = 'rejete'
            prestataire.motif_rejet_kyc = str(motif)[:255]
            prestataire.save()
            create_notification(
                prestataire.user,
                f"Votre dossier de vérification a été rejeté. Motif : {motif}",
                "systeme"
            )
            return Response({'ok': True, 'message': 'KYC rejeté', 'statut_verification': 'rejete'})
        except Prestataire.DoesNotExist:
            return Response({'error': 'Prestataire introuvable'}, status=404)

    # ── Admin : vérification des livreurs (pièce d'identité recto / verso) ────
    @action(detail=False, methods=['get'], url_path='livreurs')
    def livreurs(self, request):
        """Livreurs inscrits (filtre ?statut=en_attente|valide|refuse|suspendu), avec leurs documents."""
        from commerce.models import Livreur
        from commerce.serializers import LivreurAdminSerializer
        qs = Livreur.objects.select_related('compte').order_by('-date_inscription')
        statut = request.query_params.get('statut')
        if statut:
            qs = qs.filter(statut=statut)
        return Response(LivreurAdminSerializer(qs[:200], many=True, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='valider-livreur')
    def valider_livreur(self, request, pk=None):
        from commerce.models import Livreur
        livreur = Livreur.objects.filter(pk=pk).select_related('compte').first()
        if not livreur:
            return Response({'error': 'Livreur introuvable.'}, status=404)
        manquants = livreur.documents_manquants()
        if manquants:
            return Response({'error': 'Dossier incomplet : ' + ', '.join(manquants) + '.'}, status=400)
        livreur.statut = 'valide'
        livreur.motif_refus = ''
        livreur.save(update_fields=['statut', 'motif_refus'])
        create_notification(livreur.compte, 'Votre compte livreur est validé : activez votre disponibilité pour recevoir des courses.', 'systeme')
        return Response({'ok': True, 'statut': 'valide'})

    @action(detail=True, methods=['post'], url_path='rejeter-livreur')
    def rejeter_livreur(self, request, pk=None):
        from commerce.models import Livreur
        livreur = Livreur.objects.filter(pk=pk).select_related('compte').first()
        if not livreur:
            return Response({'error': 'Livreur introuvable.'}, status=404)
        suspendre = request.data.get('suspendre') in (True, 'true', '1', 1)
        motif = str(request.data.get('motif') or 'Documents illisibles ou non valides.')[:255]
        livreur.statut = 'suspendu' if suspendre else 'refuse'
        livreur.motif_refus = motif
        livreur.disponible = False
        livreur.save(update_fields=['statut', 'motif_refus', 'disponible'])
        create_notification(livreur.compte, (f"Votre compte livreur a été suspendu. Motif : {motif}" if suspendre
                                             else f"Votre inscription livreur a été refusée. Motif : {motif}"), 'systeme')
        return Response({'ok': True, 'statut': livreur.statut})

    # ── Admin : remboursements à effectuer ────
    @action(detail=False, methods=['get'], url_path='remboursements')
    def remboursements(self, request):
        """Paiements à rembourser (?statut=rembourse pour l'historique)."""
        statut = 'rembourse' if request.query_params.get('statut') == 'rembourse' else 'a_rembourser'
        qs = Paiement.objects.filter(statut=statut).select_related('reservation__client__user').order_by('-date_paiement')
        return Response([{
            'id': p.id, 'reference': p.transaction_ref, 'montant': float(p.montant_total), 'methode': p.methode,
            'telephone': p.telephone, 'reservation': p.reservation_id, 'date_paiement': p.date_paiement,
            'client': p.reservation.client.user.get_full_name() if p.reservation_id else '',
            'date_remboursement': p.date_remboursement, 'reference_remboursement': p.reference_remboursement,
        } for p in qs[:200]])

    @action(detail=True, methods=['post'], url_path='marquer-rembourse')
    def marquer_rembourse(self, request, pk=None):
        """L'administrateur a rendu l'argent : référence de l'opération Mobile Money obligatoire."""
        from django.db import transaction
        from django.utils import timezone
        reference_op = str(request.data.get('reference') or '').strip()[:60]
        if len(reference_op) < 4:
            return Response({'error': 'Indiquez la référence de l’opération de remboursement.'}, status=400)
        with transaction.atomic():
            p = Paiement.objects.select_for_update().filter(pk=pk).first()
            if not p or p.statut != 'a_rembourser':
                return Response({'error': 'Aucun remboursement en attente pour ce paiement.'}, status=400)
            p.statut, p.date_remboursement, p.reference_remboursement = 'rembourse', timezone.now(), reference_op
            p.save(update_fields=['statut', 'date_remboursement', 'reference_remboursement'])
        if p.reservation_id:
            create_notification(p.reservation.client.user,
                                f"Remboursement de {int(p.montant_total)} FCFA effectué (référence {reference_op}).", 'paiement')
        return Response({'ok': True, 'statut': 'rembourse'})

    # ── Admin : vérification des entreprises (formule Entreprise, gros travaux) ────
    @action(detail=False, methods=['get'], url_path='entreprises')
    def entreprises(self, request):
        """Dossiers entreprise (filtre ?statut=en_cours|verifiee|rejetee), avec la photo du RCCM."""
        qs = Compte.objects.exclude(entreprise_statut='aucun').order_by('-date_joined')
        statut = request.query_params.get('statut')
        if statut:
            qs = qs.filter(entreprise_statut=statut)
        donnees = [{
            'id': c.id, 'username': c.username, 'nom': c.get_full_name() or c.username, 'telephone': c.telephone,
            'raison_sociale': c.raison_sociale, 'rccm': c.rccm, 'nif': c.nif, 'statut': c.entreprise_statut,
            'motif_rejet': c.motif_rejet_entreprise,
            'document_rccm': request.build_absolute_uri(c.document_rccm.url) if c.document_rccm else None,
        } for c in qs[:200]]
        return Response(donnees)

    @action(detail=True, methods=['post'], url_path='valider-entreprise')
    def valider_entreprise(self, request, pk=None):
        compte = Compte.objects.filter(pk=pk).first()
        if not compte or compte.entreprise_statut == 'aucun':
            return Response({'error': 'Dossier introuvable.'}, status=404)
        compte.entreprise_statut, compte.motif_rejet_entreprise = 'verifiee', ''
        compte.save(update_fields=['entreprise_statut', 'motif_rejet_entreprise'])
        create_notification(compte, f"{compte.raison_sociale} est une entreprise vérifiée : la formule Entreprise "
                                    f"est disponible depuis « Ma formule ».", 'systeme')
        return Response({'ok': True, 'statut': 'verifiee'})

    @action(detail=True, methods=['post'], url_path='rejeter-entreprise')
    def rejeter_entreprise(self, request, pk=None):
        compte = Compte.objects.filter(pk=pk).first()
        if not compte or compte.entreprise_statut == 'aucun':
            return Response({'error': 'Dossier introuvable.'}, status=404)
        motif = str(request.data.get('motif') or 'RCCM ou NIF illisible ou non valide.')[:255]
        compte.entreprise_statut, compte.motif_rejet_entreprise = 'rejetee', motif
        compte.save(update_fields=['entreprise_statut', 'motif_rejet_entreprise'])
        create_notification(compte, f"Votre dossier entreprise a été refusé. Motif : {motif}", 'systeme')
        return Response({'ok': True, 'statut': 'rejetee'})

    # ── Admin: Gestion des Litiges (Escrow / Dispute Resolution) ────

    @action(detail=False, methods=['get'], url_path='all_litiges')
    def all_litiges(self, request):
        """Retourne toutes les réservations en statut 'en_litige' (admin only)"""
        qs = Reservation.objects.filter(statut='en_litige').select_related(
            'service__prestataire__user',
            'client__user',
            'paiement',
        ).order_by('-date_litige')
        data = []
        for r in qs:
            paiement = r.paiement
            data.append({
                'id': r.id,
                'reference': reference('RES', r.pk),
                'service_nom': r.service.nom if r.service else '',
                'prestataire_nom': (
                    r.service.prestataire.user.get_full_name() or
                    r.service.prestataire.user.username
                ) if r.service and r.service.prestataire else '',
                'prestataire_telephone': r.service.prestataire.user.telephone if r.service and r.service.prestataire else '',
                'client_nom': (
                    r.client.user.get_full_name() or r.client.user.username
                ) if r.client else '',
                'client_telephone': r.client.user.telephone if r.client else '',
                'montant': str(r.montant),
                'date_res': r.date_res.isoformat() if r.date_res else None,
                'date_litige': r.date_litige.isoformat() if r.date_litige else None,
                'litige_motif': r.litige_motif,
                'litige_description': r.litige_description,
                'litige_auteur': r.litige_auteur,
                'statut': r.statut,
                'fonds_liberes': paiement.fonds_liberes if paiement else False,
                'paiement_statut': paiement.statut if paiement else None,
                'paiement_id': paiement.id if paiement else None,
            })
        return Response(data)

    @action(detail=True, methods=['post'], url_path='resoudre-litige-rembourser')
    def resoudre_litige_rembourser(self, request, pk=None):
        """
        Résolution du litige en faveur du CLIENT : annulation + remboursement.
        Les fonds restent bloqués (non libérés au prestataire).
        Le statut passe à 'annulee'.
        """
        from django.db import transaction
        decision_note = request.data.get('decision', 'Litige résolu en faveur du client.')
        try:
            with transaction.atomic():
                reservation = Reservation.objects.select_for_update().get(pk=pk, statut='en_litige')
                reservation.statut = 'annulee'
                reservation.save()

                # Paiement Mobile Money à rendre au client : tracé jusqu'au remboursement effectif
                if reservation.paiement:
                    reservation.paiement.fonds_liberes = False
                    if reservation.paiement.statut == 'confirme' and reservation.paiement.methode != 'cash':
                        reservation.paiement.statut = 'a_rembourser'
                    reservation.paiement.save()

                # Notifier le client
                create_notification(
                    reservation.client.user,
                    f"Litige résolu. Décision : {decision_note}. Votre remboursement sera traité.",
                    "systeme"
                )
                # Notifier le prestataire
                create_notification(
                    reservation.service.prestataire.user,
                    f"Litige sur la réservation {reference('RES', reservation.pk)} résolu en faveur du client. Motif : {decision_note}",
                    "systeme"
                )
            return Response({'ok': True, 'message': 'Litige résolu – remboursement client initié.', 'statut': 'annulee'})
        except Reservation.DoesNotExist:
            return Response({'error': 'Réservation en litige introuvable.'}, status=404)
        except Exception as e:
            logger.error(f"[resoudre_litige_rembourser] Erreur : {str(e)}", exc_info=True)
            return Response({'error': 'Erreur interne. Consultez les journaux du serveur.'}, status=500)

    @action(detail=True, methods=['post'], url_path='resoudre-litige-liberer')
    def resoudre_litige_liberer(self, request, pk=None):
        """
        Résolution du litige en faveur du PRESTATAIRE : libération des fonds + statut 'terminee'.
        """
        from django.db import transaction
        decision_note = request.data.get('decision', 'Litige résolu en faveur du prestataire.')
        try:
            with transaction.atomic():
                reservation = Reservation.objects.select_for_update().get(pk=pk, statut='en_litige')
                reservation.statut = 'terminee'
                reservation.save()

                # Libérer les fonds au prestataire
                if reservation.paiement and not reservation.paiement.fonds_liberes:
                    paiement = reservation.paiement
                    paiement.fonds_liberes = True
                    paiement.save()
                    from .. import offres
                    offres.crediter(reservation.service.prestataire.user, paiement.montant_prestataire)
                    offres.crediter_plateforme(paiement.montant_frais)

                # Notifier le prestataire
                create_notification(
                    reservation.service.prestataire.user,
                    f"Litige résolu. Décision : {decision_note}. Les fonds ont été libérés sur votre solde.",
                    "systeme"
                )
                # Notifier le client
                create_notification(
                    reservation.client.user,
                    f"Litige sur la réservation {reference('RES', reservation.pk)} résolu en faveur du prestataire. Motif : {decision_note}",
                    "systeme"
                )
            return Response({'ok': True, 'message': 'Litige résolu – fonds libérés au prestataire.', 'statut': 'terminee'})
        except Reservation.DoesNotExist:
            return Response({'error': 'Réservation en litige introuvable.'}, status=404)
        except Exception as e:
            logger.error(f"[resoudre_litige_liberer] Erreur : {str(e)}", exc_info=True)
            return Response({'error': 'Erreur interne. Consultez les journaux du serveur.'}, status=500)


# ── RETRAITS (Withdrawals) ───────────────────────────────────────
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def rapport_pdf_admin(request):
    """Génère un rapport PDF mensuel pour l'admin — design moderne."""
    from ..models import Reservation, Service, Prestataire, Paiement, DemandeRetrait
    from django.utils import timezone

    if not (request.user.is_staff or hasattr(request.user, 'admin_profile')):
        return Response({'error': 'Accès réservé aux admins'}, status=403)

    now = timezone.now()
    try:
        mois = int(request.GET.get('mois', now.month))
        annee = int(request.GET.get('annee', now.year))
    except (TypeError, ValueError):
        return Response({'error': 'Paramètres mois/annee invalides.'}, status=400)
    if not (1 <= mois <= 12 and 2020 <= annee <= now.year + 1):
        return Response({'error': 'Période invalide.'}, status=400)

    # Données de base
    reservations_qs = Reservation.objects.filter(date_res__month=mois, date_res__year=annee)
    nb_reservations = reservations_qs.count()
    nb_confirmees = reservations_qs.filter(statut='confirmee').count()
    nb_terminees = reservations_qs.filter(statut='terminee').count()
    nb_annulees = reservations_qs.filter(statut='annulee').count()

    paiements_qs = Paiement.objects.filter(
        date_paiement__month=mois,
        date_paiement__year=annee,
        statut='confirme',
    )

    total_volume = sum((p.montant_total or 0) for p in paiements_qs)
    total_frais = sum((p.montant_frais or 0) for p in paiements_qs)

    nb_services = Service.objects.count()
    nb_prestataires = Prestataire.objects.count()

    # Retraits
    retraits_qs = DemandeRetrait.objects.filter(date_demande__month=mois, date_demande__year=annee)
    nb_retraits = retraits_qs.count()
    nb_retraits_valides = retraits_qs.filter(statut='validee').count()
    total_retraits_valides = sum((r.montant or 0) for r in retraits_qs.filter(statut='validee'))

    mois_nom = [
        '', 'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
        'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
    ][mois]

    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.units import cm
        from reportlab.lib import colors
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        import io

        logger.info(f"rapport_pdf_admin: start generation mois={mois} annee={annee}")

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            rightMargin=2 * cm,
            leftMargin=2 * cm,
            topMargin=2 * cm,
            bottomMargin=2 * cm,
        )
        styles = getSampleStyleSheet()

        PRIMARY = colors.HexColor('#0284c7')
        DARK = colors.HexColor('#0c2340')

        # Police Unicode pour bien gérer les accents (français)
        try:
            pdfmetrics.registerFont(TTFont('DejaVuSans', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
            pdf_font = 'DejaVuSans'
        except Exception:
            pdf_font = 'Helvetica' # Fallback standard

        title_style = ParagraphStyle('title', fontSize=22, textColor=DARK, fontName=pdf_font, spaceAfter=4)
        sub_style = ParagraphStyle('sub', fontSize=11, textColor=colors.HexColor('#64748b'), fontName=pdf_font, spaceAfter=18)
        h2_style = ParagraphStyle('h2', fontSize=14, textColor=PRIMARY, fontName=pdf_font, spaceBefore=14, spaceAfter=8)
        small_style = ParagraphStyle('small', fontSize=9.5, textColor=colors.HexColor('#334155'), fontName=pdf_font, spaceAfter=2)

        content = []
        content.append(Paragraph("Service Market – Rapport Mensuel", title_style))
        content.append(Paragraph(f"{mois_nom} {annee} · Généré le {now.strftime('%d/%m/%Y à %H:%M')}", sub_style))
        content.append(HRFlowable(width='100%', color=PRIMARY, thickness=2))
        content.append(Spacer(1, 12))

        # ── Résumé exécutif ──
        content.append(Paragraph("Résumé exécutif", h2_style))
        summary_data = [
            ['Indicateur', 'Valeur'],
            ['Total Réservations', str(nb_reservations)],
            ['Réservations confirmées', str(nb_confirmees)],
            ['Réservations terminées', str(nb_terminees)],
            ['Réservations annulées', str(nb_annulees)],
            ['Volume total des transactions', f"{total_volume:,.0f} FCFA"],
            ['Commissions & Abonnements', f"{total_frais:,.0f} FCFA"],
            ['Services actifs', str(nb_services)],
            ['Prestataires inscrits', str(nb_prestataires)],
            ['Retraits demandés', str(nb_retraits)],
            ['Retraits validés', f"{nb_retraits_valides} ({total_retraits_valides:,.0f} FCFA)"],
        ]
        t = Table(summary_data, colWidths=[10 * cm, 6 * cm])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BACKGROUND', (0, 1), (-1, -1), colors.white),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
            ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ]))
        content.append(t)
        content.append(Spacer(1, 14))

        # ── Top prestataires (réservations) ──
        content.append(Paragraph("Top Prestataires du mois", h2_style))
        from django.db.models import Count, Sum
        top_prest = (
            reservations_qs
            .values('service__prestataire__user__username', 'service__prestataire__user__first_name')
            .annotate(nb=Count('id'))
            .order_by('-nb')[:5]
        )

        if top_prest:
            prest_data = [['Prestataire', 'Réservations', 'Statut (mix)']]
            # stat "mix" rapide: nb confirmées (si dispo), sinon '-'
            for p in top_prest:
                prest_user_username = p['service__prestataire__user__username']
                prest_confirmed = reservations_qs.filter(
                    service__prestataire__user__username=prest_user_username,
                    statut='confirmee',
                ).count()
                prest_data.append([
                    f"{p['service__prestataire__user__first_name'] or ''} @{prest_user_username}",
                    str(p['nb']),
                    f"{prest_confirmed} confirmées",
                ])

            tp = Table(prest_data, colWidths=[7.5 * cm, 3.5 * cm, 5 * cm])
            tp.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 9.6),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 5),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (1, 1), (1, -1), 'CENTER'),
            ]))
            content.append(tp)
            content.append(Spacer(1, 14))

        # ── Services (top par chiffre d'affaires) ──
        content.append(Paragraph("Top Services (CA) — confirmés", h2_style))
        top_services_ca = (
            Service.objects
            .filter(reservations__date_res__month=mois, reservations__date_res__year=annee)
            .filter(reservations__paiement__statut='confirme')
            .values('nom')
            .annotate(rev=Sum('reservations__paiement__montant_prestataire'), nb=Count('reservations'))
            .order_by('-rev')[:5]
        )

        if top_services_ca:
            svc_data = [['Service', 'Réservations', 'CA (FCFA)']]
            for s in top_services_ca:
                svc_data.append([s['nom'], str(s['nb']), f"{(s['rev'] or 0):,.0f}"])

            ts = Table(svc_data, colWidths=[9 * cm, 3.5 * cm, 3.5 * cm])
            ts.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 9.6),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 5),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (1, 1), (1, -1), 'CENTER'),
                ('ALIGN', (2, 1), (2, -1), 'RIGHT'),
            ]))
            content.append(ts)
            content.append(Spacer(1, 14))

        # ── Réservations du mois (détails limités) ──
        content.append(Paragraph("Réservations du mois (détails) — limitées", h2_style))
        # On limite pour garder le PDF lisible
        reservations_limited = (
            reservations_qs
            .select_related('client__user', 'service__prestataire__user', 'service')
            .order_by('-date_res')[:20]
        )

        if reservations_limited:
            res_data = [['ID', 'Client', 'Service', 'Prestataire', 'Statut', 'Date']]
            for r in reservations_limited:
                client_username = r.client.user.username if r.client_id else '-'
                prest_user = r.service.prestataire.user.username if r.service_id else '-'
                res_data.append([
                    str(r.id),
                    client_username,
                    r.service.nom if r.service_id else '-',
                    prest_user,
                    r.statut,
                    r.date_res.strftime('%d/%m/%Y'),
                ])

            tr = Table(res_data, colWidths=[1.2 * cm, 3.2 * cm, 4.5 * cm, 3.2 * cm, 2.2 * cm, 2.0 * cm])
            tr.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 8.6),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 4),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (1, 1), (-1, -1), 'LEFT'),
            ]))
            content.append(tr)
            content.append(Spacer(1, 14))

        # ── Paiements confirmés (détails limités) ──
        content.append(Paragraph("Paiements confirmés (détails) — limitées", h2_style))
        paiements_limited = (
            paiements_qs
            .select_related('reservation__client__user', 'reservation__service', 'reservation__service__prestataire__user')
            .order_by('-date_paiement')[:20]
        )

        if paiements_limited:
            pay_data = [['ID Paiement', 'Réservation', 'Client', 'Service', 'Prestataire', 'Montant', 'Date']]
            for p in paiements_limited:
                pay_data.append([
                    str(p.id),
                    str(p.reservation_id),
                    p.reservation.client.user.username,
                    p.reservation.service.nom,
                    p.reservation.service.prestataire.user.username,
                    f"{(p.montant_prestataire or 0):,.0f}",
                    p.date_paiement.strftime('%d/%m/%Y') if p.date_paiement else '-',
                ])

            tpays = Table(pay_data, colWidths=[2.0 * cm, 1.8 * cm, 3.0 * cm, 3.8 * cm, 3.0 * cm, 2.2 * cm, 2.0 * cm])
            tpays.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 8.4),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 4),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (5, 1), (5, -1), 'RIGHT'),
            ]))
            content.append(tpays)
            content.append(Spacer(1, 14))

        # ── Retraits de fonds (détails limités) ──
        retraits_limited = (
            retraits_qs
            .select_related('prestataire__user')
            .order_by('-date_demande')[:20]
        )

        if retraits_limited:
            content.append(Paragraph("Retraits de fonds du mois (détails) — limités", h2_style))
            ret_data = [['ID', 'Prestataire', 'Montant', 'Méthode', 'Numéro', 'Statut', 'Date']]
            for r in retraits_limited:
                ret_data.append([
                    str(r.id),
                    r.prestataire.user.get_full_name() or r.prestataire.user.username,
                    f"{(r.montant or 0):,.0f} F",
                    r.methode.upper(),
                    r.numero_paiement,
                    r.get_statut_display(),
                    r.date_demande.strftime('%d/%m/%Y'),
                ])

            t_ret = Table(ret_data, colWidths=[1.0 * cm, 4.2 * cm, 2.5 * cm, 2.0 * cm, 2.8 * cm, 2.5 * cm, 2.2 * cm])
            t_ret.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'DejaVuSans'),
                ('FONTSIZE', (0, 0), (-1, -1), 8.4),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')]),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#94a3b8')),
                ('PADDING', (0, 0), (-1, -1), 4),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ALIGN', (2, 1), (2, -1), 'RIGHT'),
            ]))
            content.append(t_ret)
            content.append(Spacer(1, 14))

        content.append(Paragraph(
            "© Service Market Togo · Rapport confidentiel",
            ParagraphStyle('footer', fontSize=8, textColor=colors.HexColor('#94a3b8'), fontName='DejaVuSans')
        ))

        doc.build(content)
        buffer.seek(0)

        filename = f"rapport_servicemarket_{annee}_{mois:02d}.pdf"
        response = HttpResponse(buffer.read(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response

    except ImportError as e:
        return Response(
            {
                'message': 'reportlab non installé (ou dépendance manquante). Installe : pip install reportlab',

                'data': {
                    'mois': mois_nom,
                    'annee': annee,
                    'nb_reservations': nb_reservations,
                    'total_revenus': float(total_revenus),
                    'nb_services': nb_services,
                    'nb_prestataires': nb_prestataires,
                }
            },
            status=500
        )
    except Exception as e:
        return Response(
            {
                'message': 'Erreur de génération PDF.',

                'data': {
                    'mois': mois_nom,
                    'annee': annee,
                    'nb_reservations': nb_reservations,
                    'total_revenus': float(total_revenus),
                    'nb_services': nb_services,
                    'nb_prestataires': nb_prestataires,
                }
            },
            status=500
        )
