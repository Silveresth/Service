from rest_framework import viewsets, permissions, status, serializers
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
logger = logging.getLogger(__name__)
from django.views.decorators.csrf import csrf_exempt
from django.shortcuts import get_object_or_404
from django.http import JsonResponse, HttpResponse
from django.utils import timezone

from ..models import Compte, Client, Prestataire, Service, Reservation, Paiement, Evaluation, Categorie, Atelier, Message, Notification, DemandeRetrait, AbonnementSouscription, FCMDevice, Signalement, Favori
from ..serializers import (
    CompteSerializer, CompteUpdateSerializer, RegisterClientSerializer, RegisterPrestataireSerializer,
    ServiceSerializer, ReservationSerializer, PaiementSerializer,
    EvaluationSerializer, CategorieSerializer, AtelierSerializer, PrestataireSerializer,
    MessageSerializer, NotificationSerializer, DemandeRetraitSerializer, SignalementSerializer, FavoriSerializer,
    PublicPrestataireSerializer,
)
from ..utils_notifications import create_notification, send_notification_ws, send_fcm_push
from .helpers import (
    expirer_abonnement_si_necessaire,
    expirer_abonnement_client_si_necessaire,
    get_souscription_valide,
    enregistrer_paiement_abonnement,
    liberer_fonds_escrow,
    LoginRateThrottle,
    ChatbotRateThrottle
)

class CategorieViewSet(viewsets.ModelViewSet):
    queryset = Categorie.objects.all()
    serializer_class = CategorieSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [permissions.IsAdminUser()]


# ── Service ──────────────────────────────────────────────────────
class ServiceViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        from django.db.models import Avg, Count
        qs = Service.objects.select_related('categorie', 'prestataire__user') \
                             .prefetch_related('images', 'prestataire__portfolio') \
                             .annotate(
                                 annotated_note_avg=Avg('reservations__evaluation__note'),
                                 annotated_nb_notes=Count('reservations__evaluation', distinct=True)
                             ).all()
        
        # Filtrer par prestataire si le paramètre est fourni
        prestataire_id = self.request.query_params.get('prestataire')
        if prestataire_id:
            qs = qs.filter(prestataire_id=prestataire_id)
            
        # Filtrer par catégorie si le paramètre est fourni
        categorie_id = self.request.query_params.get('categorie')
        if categorie_id:
            qs = qs.filter(categorie_id=categorie_id)
            
        # Recherche textuelle intelligente
        q = self.request.query_params.get('search')
        if q:
            # Récupérer tous les services pour effectuer le filtrage intelligent en Python
            all_services = list(qs)
            matching_ids = []
            
            import unicodedata
            def normalize_text(text):
                if not text:
                    return ""
                normalized = unicodedata.normalize('NFD', text)
                stripped = "".join(c for c in normalized if unicodedata.category(c) != 'Mn')
                return stripped.lower().replace('-', ' ').replace("'", ' ')

            q_norm = normalize_text(q)
            q_words = [w for w in q_norm.split(' ') if len(w) >= 3]

            def word_root_match(a, b):
                if not a or not b:
                    return False
                if a == b:
                    return True
                shortest = min(len(a), len(b))
                if shortest < 4:
                    return False
                common = 0
                for ca, cb in zip(a, b):
                    if ca != cb:
                        break
                    common += 1
                return common >= 5 or (common >= 4 and common >= shortest - 1)

            def texte_correspond_a(mot_reference_norm, texte_norm, mots_texte):
                if not mot_reference_norm:
                    return False
                if mot_reference_norm in texte_norm or texte_norm in mot_reference_norm:
                    return True
                for mot_ref in mot_reference_norm.split(' '):
                    if len(mot_ref) < 4:
                        continue
                    if any(word_root_match(mot_ref, w) for w in mots_texte):
                        return True
                return False

            CATEGORY_SYNONYMS = {
                "plomberie": ["plombier", "plombiers", "plomberie", "fuite", "tuyau", "tuyauterie", "robinet", "wc", "douche"],
                "electricite": ["electricien", "electriciens", "electricite", "courant", "panne", "cable", "prise", "ampoule", "compteur"],
                "menage": ["menage", "nettoyage", "propre", "balayer", "lessive", "lavage", "nettoyer", "proprete"],
                "menuiserie": ["menuisier", "menuisiers", "menuiserie", "bois", "porte", "table", "chaise", "meuble", "lit"],
                "informatique": ["informaticien", "informaticiens", "informatique", "ordinateur", "pc", "reparation", "logiciel", "depannage", "reseau"],
                "mecanique": ["mecanicien", "mecaniciens", "mecanique", "voiture", "moto", "panne", "moteur", "garage", "frein"],
                "coiffure": ["coiffeur", "coiffeuse", "coiffeuses", "coiffeurs", "coiffure", "tresses", "cheveux", "tresse", "maquillage", "ongles", "esthetique"],
                "peinture": ["peintre", "peintres", "peinture", "peintures", "peindre", "badigeon", "badigeonner", "mur", "murs", "facade", "facades", "decoration", "laque", "enduit"],
                "maconnerie": ["macon", "macons", "maconnerie", "beton", "ciment", "construction", "chantier", "carrelage"],
                "climatisation": ["climatiseur", "climatiseurs", "climatisation", "clim", "froid", "frigoriste", "refrigerateur", "congelateur"],
            }

            # Trouver les catégories correspondantes via les synonymes
            matched_synonym_categories = []
            for cat_name, synonyms in CATEGORY_SYNONYMS.items():
                if any(word_root_match(syn, w) for syn in synonyms for w in q_words) or any(syn in q_norm for syn in synonyms):
                    matched_synonym_categories.append(cat_name)

            for s in all_services:
                s_nom_norm = normalize_text(s.nom)
                s_desc_norm = normalize_text(s.description)
                s_cat_norm = normalize_text(s.categorie.nom if s.categorie else "")
                s_pres_norm = normalize_text(s.prestataire.specialite if s.prestataire else "")

                # 1. Match direct ou racine sur nom/description
                if texte_correspond_a(s_nom_norm, q_norm, q_words) or texte_correspond_a(s_desc_norm, q_norm, q_words):
                    matching_ids.append(s.id)
                    continue

                # 2. Match sur catégorie
                if s_cat_norm and texte_correspond_a(s_cat_norm, q_norm, q_words):
                    matching_ids.append(s.id)
                    continue

                # 3. Match sur spécialité prestataire
                if s_pres_norm and texte_correspond_a(s_pres_norm, q_norm, q_words):
                    matching_ids.append(s.id)
                    continue

                # 4. Match via les synonymes de catégorie
                if s_cat_norm and any(texte_correspond_a(cat, s_cat_norm, [w for w in s_cat_norm.split(' ') if len(w) >= 3]) for cat in matched_synonym_categories):
                    matching_ids.append(s.id)
                    continue

            qs = qs.filter(id__in=matching_ids)
            
        return qs



    def perform_create(self, serializer):
        from rest_framework.exceptions import PermissionDenied
        if getattr(self.request.user, 'type_compte', '') != 'prestataire':
            raise PermissionDenied('Seuls les prestataires peuvent publier un service.')
        prestataire, created = Prestataire.objects.get_or_create(user=self.request.user)
        if created:
            logger.info(f"Created missing Prestataire profile for user {self.request.user.username}")
        prestataire = expirer_abonnement_si_necessaire(prestataire)

        # Enforce subscription plan limits
        current_count = Service.objects.filter(prestataire=prestataire).count()
        plan = prestataire.type_abonnement
        limit = 3
        if plan == 'pro':
            limit = 10
        elif plan == 'prestige':
            limit = 1000  # Virtual unlimited
            
        if current_count >= limit:
            raise serializers.ValidationError({
                'error': f"Limite de services atteinte pour votre forfait {plan.upper()} ({limit} services maximum). Veuillez mettre à niveau votre abonnement."
            })
            
        service = serializer.save(prestataire=prestataire)
        
        # Enregistrer les images additionnelles
        from ..models import ServiceImage
        images_data = self.request.FILES.getlist('uploaded_images')
        for img in images_data:
            ServiceImage.objects.create(service=service, image=img)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Vous ne pouvez modifier que vos propres services'}, status=403)
            
        response = super().update(request, *args, **kwargs)
        
        # Gérer les images additionnelles
        from ..models import ServiceImage
        if request.data.get('clear_gallery') == 'true' or request.data.get('clear_gallery') is True:
            instance.images.all().delete()
            
        images_data = request.FILES.getlist('uploaded_images')
        for img in images_data:
            ServiceImage.objects.create(service=instance, image=img)
            
        return response

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Vous ne pouvez supprimer que vos propres services'}, status=403)
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def supprimer_image(self, request, pk=None):
        """Supprime une image spécifique de la galerie du service"""
        service = self.get_object()
        if service.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Non autorisé'}, status=403)
            
        image_id = request.data.get('image_id')
        if not image_id:
            return Response({'error': "Veuillez fournir image_id"}, status=400)
            
        from ..models import ServiceImage
        try:
            img = service.images.get(id=image_id)
            img.delete()
            return Response({'message': 'Image supprimée avec succès'}, status=200)
        except ServiceImage.DoesNotExist:
            return Response({'error': 'Image non trouvée'}, status=404)

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def mes_services(self, request):
        try:
            prestataire = Prestataire.objects.get(user=request.user)
            services = Service.objects.filter(prestataire=prestataire).select_related('categorie').prefetch_related('images')
            return Response(ServiceSerializer(services, many=True, context={'request': request}).data)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)

    @action(detail=False, methods=['get'], url_path='fomo', permission_classes=[permissions.AllowAny])
    def fomo_activities(self, request):
        """Activités RÉELLES récentes de la plateforme (aucune donnée inventée :
        les faux quartiers aléatoires et messages fictifs ont été supprimés, ils
        constituaient une pratique commerciale trompeuse)."""
        import random
        from ..models import Reservation, Prestataire, Service

        activities = []

        # 1. Évaluations réelles (auteur anonymisé « Prénom N. »)
        try:
            evals = Evaluation.objects.order_by('-id')[:5]
            for ev in evals:
                res = ev.reservation.select_related('service', 'client__user').first()
                if not res:
                    continue
                u = res.client.user
                auteur = f"{u.first_name} {u.last_name[:1]}.".strip() if u.first_name else "Un client"
                activities.append({
                    "msg": f"{auteur} a noté {ev.note}/5 le service '{res.service.nom}'.",
                    "type": "evaluation",
                    "icon": "bi-star-fill"
                })
        except Exception:
            pass

        # 2. Réservations réelles, avec la ville réelle du prestataire
        try:
            res = Reservation.objects.select_related('service__prestataire').order_by('-id')[:5]
            for r in res:
                ville = (r.service.prestataire.ville or '').strip()
                lieu = f" à {ville}" if ville else ''
                activities.append({
                    "msg": f"Une réservation pour '{r.service.nom}' vient d'être effectuée{lieu}.",
                    "type": "reservation",
                    "icon": "bi-calendar-check-fill"
                })
        except Exception:
            pass
            
        # 3. Artisans vérifiés récents
        try:
            verified_pros = Prestataire.objects.filter(statut_verification='verifie').select_related('user').order_by('-id')[:5]
            for pro in verified_pros:
                name = pro.user.get_full_name() or pro.user.username
                activities.append({
                    "msg": f"Confiance : L'artisan {name} ({pro.specialite or 'Artisan'}) a validé ses documents KYC !",
                    "type": "trust",
                    "icon": "bi-patch-check-fill"
                })
        except Exception:
            pass

        # 4. Services récemment créés
        try:
            servs = Service.objects.select_related('categorie', 'prestataire__user').order_by('-id')[:5]
            for s in servs:
                pro_name = s.prestataire.user.get_full_name() or s.prestataire.user.username
                activities.append({
                    "msg": f"Nouveau service : '{s.nom}' proposé par {pro_name} dans la catégorie {s.categorie.nom} !",
                    "type": "mission",
                    "icon": "bi-lightning-charge-fill"
                })
        except Exception:
            pass

        random.shuffle(activities)
        return Response(activities[:15])


# ── Prestataire ──────────────────────────────────────────────────
class PrestataireViewSet(viewsets.ReadOnlyModelViewSet):
    # Profil public : sans solde, KYC, numéros Mobile Money ni coordonnées privées
    serializer_class = PublicPrestataireSerializer
    permission_classes = [permissions.AllowAny]

    def get_serializer_class(self):
        # Les administrateurs voient la fiche complète (numéros, KYC, solde)
        if self.request.user.is_authenticated and self.request.user.is_staff:
            return PrestataireSerializer
        return PublicPrestataireSerializer

    def get_queryset(self):
        from django.db.models import Avg, Count
        # Exclure les administrateurs (is_staff = True) de la liste publique des prestataires
        queryset = Prestataire.objects.select_related('user') \
                                     .prefetch_related('portfolio', 'souscriptions_abonnement') \
                                     .filter(user__is_staff=False) \
                                     .annotate(
                                         annotated_services_count=Count('services', distinct=True),
                                         annotated_reservations_count=Count('services__reservations', distinct=True),
                                         annotated_note_moyenne=Avg('services__reservations__evaluation__note')
                                     )
        statut = self.request.query_params.get('statut_verification')
        if statut == 'verifie':
            from django.db.models import Q
            from django.utils import timezone
            now = timezone.now()
            queryset = queryset.filter(
                Q(statut_verification='verifie') |
                Q(
                     Q(type_abonnement__in=['pro', 'prestige']) &
                     (Q(date_expiration_abonnement__isnull=True) | Q(date_expiration_abonnement__gt=now))
                )
            )
        elif statut:
            queryset = queryset.filter(statut_verification=statut)
        return queryset

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def souscrire_abonnement(self, request):
        """Allows a provider to purchase or upgrade/downgrade their subscription plan"""
        try:
            prestataire = Prestataire.objects.select_related('user').get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': 'Profil prestataire non trouvé.'}, status=404)

        plan = request.data.get('plan')
        if plan not in ['gratuit', 'pro', 'prestige']:
            return Response({'error': "Plan invalide. Choisissez 'gratuit', 'pro' ou 'prestige'."}, status=400)

        from django.utils import timezone

        prestataire = expirer_abonnement_si_necessaire(prestataire)

        # Downgrading to Gratuit is free and immediate. On NE réinitialise PAS
        # abonnement_paye_type / abonnement_paye_expiration : le prestataire a
        # déjà payé cette période, on garde donc le souvenir de ce plan payant
        # pour lui permettre de le réactiver gratuitement plus tard, tant que
        # sa période de 30 jours n'est pas terminée.
        if plan == 'gratuit':
            prestataire.type_abonnement = 'gratuit'
            prestataire.date_expiration_abonnement = None
            prestataire.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])
            
            try:
                create_notification(
                    request.user,
                    "Votre abonnement a été mis en veille sur la formule gratuite. "
                    "Vous pourrez réactiver votre formule payante sans frais tant qu'elle reste valide.",
                    "compte"
                )
            except Exception:
                pass
                
            return Response(PrestataireSerializer(prestataire, context={'request': request}).data)

        # Réactivation gratuite : CE plan précis a déjà été payé et sa
        # période de 30 jours n'est pas encore écoulée -> on ne débite pas
        # à nouveau. Ceci n'affecte ni ne dépend d'un autre plan déjà payé.
        souscription_valide = get_souscription_valide(prestataire, plan)
        if souscription_valide:
            prestataire.type_abonnement = plan
            prestataire.date_expiration_abonnement = souscription_valide.date_expiration
            prestataire.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])

            try:
                create_notification(
                    request.user,
                    f"Abonnement {plan.upper()} réactivé sans frais (déjà payé jusqu'au "
                    f"{prestataire.date_expiration_abonnement.strftime('%d/%m/%Y')}).",
                    "compte"
                )
            except Exception:
                pass

            return Response(PrestataireSerializer(prestataire, context={'request': request}).data)

        # Subscription costs
        costs = {
            'pro': 5000,
            'prestige': 15000
        }
        cost = costs[plan]

        if prestataire.solde < cost:
            return Response({
                'error': f"Solde insuffisant. Le coût de l'abonnement {plan.upper()} est de {cost:,} FCFA. "
                         f"Votre solde actuel est de {float(prestataire.solde):,} FCFA. "
                         f"Vous pouvez recharger votre solde, ou payer directement par Mobile Money "
                         f"(Flooz / Mix by Yas) via l'option 'Payer par Mobile Money'."
            }, status=400)

        # Deduct cost from balance and set subscription parameters
        from django.db import transaction
        import uuid
        from ..models import Paiement
        with transaction.atomic():
            prestataire = Prestataire.objects.select_for_update().get(id=prestataire.id)
            expiration = timezone.now() + timezone.timedelta(days=30)
            prestataire.solde -= cost
            prestataire.save(update_fields=['solde'])
            enregistrer_paiement_abonnement(prestataire, plan, expiration)

            # Record the subscription purchase in Paiement table
            Paiement.objects.create(
                prestataire=prestataire,
                type_abonnement_vise=plan,
                montant_total=cost,
                montant_prestataire=0,
                montant_frais=cost,  # 100% is kept as platform fee/revenue
                statut='confirme',
                methode='flooz',
                telephone=prestataire.numero_flooz or prestataire.numero_mix or '',
                transaction_ref=f"SUB-{uuid.uuid4().hex[:12].upper()}",
            )

        # Create notification for the provider
        try:
            create_notification(
                request.user,
                f"Félicitations ! Votre abonnement {plan.upper()} a été activé avec succès pour 30 jours (débit de {cost:,} FCFA de votre solde).",
                "compte"
            )
        except Exception:
            pass

        return Response(PrestataireSerializer(prestataire, context={'request': request}).data)

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def stats(self, request):
        """Prestataire analytics dashboard stats"""
        try:
            prestataire, created = Prestataire.objects.select_related('user').get_or_create(user=request.user)
            if created:
                logger.info(f"Created missing Prestataire profile for user {request.user.username}")
        except Exception as e:
            logger.error(f"Prestataire profile error for {request.user.username}: {e}")
            return Response({'error': 'Profil prestataire non trouvé'}, status=404)

        prestataire = expirer_abonnement_si_necessaire(prestataire)

        from django.db.models import Count, Avg, Q, Sum
        from django.db.models.functions import TruncMonth
        from ..serializers import PrestataireStatsSerializer
        
        # Total revenue (confirmed paiements)
        total_revenue = Paiement.objects.filter(
            reservation__service__prestataire=prestataire,
            statut='confirme'
        ).aggregate(revenue=Sum('montant_prestataire'))['revenue'] or 0
        
        # Reservations
        total_reservations = Reservation.objects.filter(service__prestataire=prestataire).count()
        confirmed_reservations = Reservation.objects.filter(
            service__prestataire=prestataire,
            statut__in=['confirmee', 'terminee']
        ).count()
        acceptance_rate = (confirmed_reservations / total_reservations * 100) if total_reservations else 0
        
        # Notes
        avg_note = Evaluation.objects.filter(
            reservation__service__prestataire=prestataire
        ).aggregate(avg=Avg('note'))['avg']
        nb_notes = Evaluation.objects.filter(
            reservation__service__prestataire=prestataire
        ).count()
        
        # Services count
        services_count = Service.objects.filter(prestataire=prestataire).count()
        
        # Ateliers count
        ateliers_count = Atelier.objects.filter(prestataire=prestataire).count()
        
        # Category avg revenue (competitor benchmark)
        prestataire_category = Service.objects.filter(prestataire=prestataire).first()
        category_avg_revenue = 0
        if prestataire_category:
            category_avg_revenue = Paiement.objects.filter(
                reservation__service__categorie=prestataire_category.categorie,
                statut='confirme'
            ).aggregate(avg=Avg('montant_prestataire'))['avg'] or 0
        
        # Monthly revenue (last 6 months) — toujours 6 mois glissants avec labels
        from datetime import date as _date

        _today = _date.today()
        _MOIS_FR = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc']

        # Récupérer tous les paiements avec leur mois
        _raw = Paiement.objects.filter(
            reservation__service__prestataire=prestataire,
            statut='confirme'
        ).annotate(month=TruncMonth('date_paiement')) \
         .values('month') \
         .annotate(rev=Sum('montant_prestataire'))

        _map = {}
        for _row in _raw:
            if _row['month']:
                _map[(_row['month'].year, _row['month'].month)] = float(_row['rev'] or 0)

        revenue_monthly = []
        monthly_labels = []
        
        curr_year = _today.year
        curr_month = _today.month
        
        months_list = []
        for _i in range(6):
            months_list.append((curr_year, curr_month))
            curr_month -= 1
            if curr_month == 0:
                curr_month = 12
                curr_year -= 1
                
        # Chronological order: oldest to newest
        months_list.reverse()

        for _year, _month in months_list:
            revenue_monthly.append(_map.get((_year, _month), 0.0))
            monthly_labels.append(_MOIS_FR[_month - 1])

        # Top 3 services — calcul du CA par service
        # Modèle:
        # - Reservation.service => Service (related_name='reservations')
        # - Reservation.paiement => Paiement (OneToOneField related_name='reservation_liee')
        # Donc: Service -> reservations -> paiement (via reservation_liee) -> montant_prestataire
        top_services = list(
            Service.objects.filter(prestataire=prestataire).annotate(
                revenue=Sum(
                    'reservations__paiement__montant_prestataire',
                    filter=Q(reservations__paiement__statut='confirme')
                )
            ).order_by('-revenue')[:3].values('nom', 'revenue')
        )
        top_services = [{'nom': s['nom'], 'revenue': float(s['revenue'] or 0)} for s in top_services]

        
        data = {
            'total_revenue': total_revenue,
            'total_reservations': total_reservations,
            'acceptance_rate': round(acceptance_rate, 1),
            'avg_note': round(float(avg_note or 0), 1) if avg_note else None,
            'nb_notes': nb_notes,
            'services_count': services_count,
            'ateliers_count': ateliers_count,
            'category_avg_revenue': category_avg_revenue,
            'revenue_monthly': revenue_monthly,
            'monthly_labels': monthly_labels,
            'top_services': top_services,
            'solde': float(prestataire.solde or 0),
            'statut_activite': prestataire.statut_activite,
            'portfolio': prestataire.portfolio.all(),
            'type_abonnement': prestataire.type_abonnement,
            'date_expiration_abonnement': prestataire.date_expiration_abonnement,
            'abonnement_paye_type': prestataire.abonnement_paye_type,
            'abonnement_paye_expiration': prestataire.abonnement_paye_expiration,
            'abonnements_payes': {
                s.type_abonnement: s.date_expiration
                for s in prestataire.souscriptions_abonnement.all()
            },
            'statut_verification': prestataire.statut_verification,
        }

        
        try:
            serializer = PrestataireStatsSerializer(data)
            return Response(serializer.data)
        except Exception as e:
            logger.exception(f"Stats serializer error: {e}")
            return Response(data, status=200)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def modifier_statut(self, request):
        """Met à jour le statut d'activité en temps réel du prestataire"""
        try:
            prestataire = Prestataire.objects.get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)
            
        nouveau_statut = request.data.get('statut_activite')
        if nouveau_statut not in ['disponible', 'occupe', 'hors_ligne']:
            return Response({'error': "Statut d'activité invalide."}, status=400)
            
        prestataire.statut_activite = nouveau_statut
        prestataire.save()
        return Response({
            'message': "Statut d'activité mis à jour",
            'statut_activite': prestataire.statut_activite
        }, status=200)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def ajouter_portfolio(self, request):
        """Ajoute des images de réalisations au portfolio du prestataire"""
        try:
            prestataire = Prestataire.objects.get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)
            
        from ..models import PrestatairePortfolio
        images_data = request.FILES.getlist('uploaded_portfolio')
        description = request.data.get('description', '')
        
        portfolio_items = []
        for img in images_data:
            item = PrestatairePortfolio.objects.create(prestataire=prestataire, image=img, description=description)
            portfolio_items.append(item)
            
        from ..serializers import PrestatairePortfolioSerializer
        return Response({
            'message': 'Images ajoutées au portfolio',
            'portfolio': PrestatairePortfolioSerializer(portfolio_items, many=True, context={'request': request}).data
        }, status=201)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def supprimer_portfolio(self, request):
        """Supprime une image du portfolio du prestataire"""
        try:
            prestataire = Prestataire.objects.get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)
            
        portfolio_id = request.data.get('portfolio_id')
        if not portfolio_id:
            return Response({'error': "Veuillez fournir portfolio_id"}, status=400)
            
        from ..models import PrestatairePortfolio
        try:
            item = prestataire.portfolio.get(id=portfolio_id)
            item.delete()
            return Response({'message': 'Réalisation supprimée du portfolio'}, status=200)
        except PrestatairePortfolio.DoesNotExist:
            return Response({'error': 'Réalisation non trouvée'}, status=404)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def soumettre_kyc(self, request):
        """Soumettre les documents KYC du prestataire"""
        try:
            prestataire = Prestataire.objects.get(user=request.user)
        except Prestataire.DoesNotExist:
            return Response({'error': "Vous n'êtes pas prestataire"}, status=403)
            
        identite = request.FILES.get('document_identite')
        certification = request.FILES.get('document_certification')
        
        if not identite and not certification:
            return Response({'error': 'Veuillez envoyer au moins un document (identité ou certification).'}, status=400)
            
        if identite:
            prestataire.document_identite = identite
        if certification:
            prestataire.document_certification = certification
            
        # --- Smile Identity Integration (Automated KYC & Liveness Check) ---
        liveness_verified = request.data.get('liveness_verified')
        biometric_score = request.data.get('biometric_confidence_score')
        ocr_extracted_data = request.data.get('ocr_extracted_data')
        
        is_auto_verified = False
        score_val = 0.0
        
        if liveness_verified == 'true' and biometric_score:
            try:
                score_val = float(biometric_score)
            except ValueError:
                score_val = 0.0
                
            if score_val >= 90.0:
                is_auto_verified = True
                
        if is_auto_verified:
            prestataire.statut_verification = 'verifie'
            # Automatic extraction & updating of Togo CNI / Passport details
            import json
            try:
                if ocr_extracted_data:
                    ocr_data = json.loads(ocr_extracted_data)
                    user = prestataire.user
                    modified_user = False
                    if ocr_data.get('firstname') and not user.first_name:
                        user.first_name = ocr_data['firstname']
                        modified_user = True
                    if ocr_data.get('lastname') and not user.last_name:
                        user.last_name = ocr_data['lastname']
                        modified_user = True
                    if modified_user:
                        user.save()
            except Exception as e:
                logger.warning(f"[SmileID OCR] Impossible de parser/enregistrer les donnees OCR : {e}")
        else:
            prestataire.statut_verification = 'en_cours'
            
        prestataire.save()
        
        from ..models import Administrateur
        # Notify user and admins
        if is_auto_verified:
            create_notification(
                prestataire.user,
                f"Félicitations ! Vos documents KYC ont été vérifiés automatiquement par l'IA de Smile Identity (Score de confiance biométrique : {score_val}%). Votre badge 'Artisan vérifié' est maintenant actif !",
                'systeme'
            )
            # Notify admins of automated verification
            for admin_profile in Administrateur.objects.all():
                create_notification(
                    admin_profile.user,
                    f"Vérification automatique KYC réussie pour @{prestataire.user.username} via Smile Identity (Liveness check validé, Confiance : {score_val}%).",
                    'systeme'
                )
        else:
            # Fallback manual validation path
            for admin_profile in Administrateur.objects.all():
                create_notification(
                    admin_profile.user,
                    f"KYC soumis manuellement par le Prestataire {prestataire.user.username}. En attente de validation.",
                    'systeme'
                )
            
        return Response(PrestataireSerializer(prestataire, context={'request': request}).data)




class AtelierViewSet(viewsets.ModelViewSet):
    serializer_class = AtelierSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        from django.db.models import Q
        from django.utils import timezone
        now = timezone.now()
        # Modification / suppression : le propriétaire accède toujours à ses
        # ateliers (avant, un prestataire non vérifié ne pouvait pas modifier le sien : 404).
        if self.action not in ['list', 'retrieve'] and self.request.user.is_authenticated:
            if self.request.user.is_staff:
                return Atelier.objects.all()
            return Atelier.objects.filter(prestataire__user=self.request.user)
        qs = Atelier.objects.filter(
            est_actif=True
        ).filter(
            Q(prestataire__statut_verification='verifie') |
            Q(
                Q(prestataire__type_abonnement__in=['pro', 'prestige']) &
                (Q(prestataire__date_expiration_abonnement__isnull=True) | Q(prestataire__date_expiration_abonnement__gt=now))
            )
        ).select_related('prestataire__user').prefetch_related('prestataire__portfolio')
        # Filtre optionnel : ateliers d'un prestataire (évite de charger toute la liste)
        prestataire_id = self.request.query_params.get('prestataire')
        if prestataire_id and str(prestataire_id).isdigit():
            qs = qs.filter(prestataire_id=int(prestataire_id))
        return qs

    def perform_create(self, serializer):
        from rest_framework.exceptions import PermissionDenied
        if getattr(self.request.user, 'type_compte', '') != 'prestataire':
            raise PermissionDenied('Seuls les prestataires peuvent créer un atelier.')
        prestataire, created = Prestataire.objects.get_or_create(user=self.request.user)
        if created:
            logger.info(f"Created missing Prestataire profile for {self.request.user.username} in Atelier")
        serializer.save(prestataire=prestataire)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Vous ne pouvez modifier que vos propres ateliers'}, status=403)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.prestataire.user != request.user and not request.user.is_staff:
            return Response({'error': 'Vous ne pouvez supprimer que vos propres ateliers'}, status=403)
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def mes_ateliers(self, request):
        prestataire, created = Prestataire.objects.get_or_create(user=request.user)
        if created:
            logger.info(f"Created missing Prestataire profile for {request.user.username} in mes_ateliers")
        ateliers = Atelier.objects.filter(prestataire=prestataire)
        return Response(AtelierSerializer(ateliers, many=True).data)


# ── Evaluation ──────────────────────────────────────────────────
