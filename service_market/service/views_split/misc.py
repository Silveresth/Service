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
    MessageSerializer, NotificationSerializer, DemandeRetraitSerializer, SignalementSerializer, FavoriSerializer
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

def points_fidelite_prestataire(prest):
    """Points = 15 par client DISTINCT ayant eu une prestation terminée
    + 5 par service (plafonné à 4 services). Avant, 10 services créés en une
    minute suffisaient à débloquer le code promo, et un faux client pouvait
    enchaîner des prestations « terminées » pour gonfler les points."""
    clients_distincts = (Reservation.objects.filter(service__prestataire=prest, statut='terminee')
                         .values('client').distinct().count())
    services_count = min(Service.objects.filter(prestataire=prest).count(), 4)
    return clients_distincts * 15 + services_count * 5


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_points_fidelite(request):
    """Retourne les points et le niveau de fidélité du client ou du prestataire connecté (calculé dynamiquement)."""
    is_prestataire = hasattr(request.user, 'prestataire_profile')

    if is_prestataire:
        try:
            prest = request.user.prestataire_profile
        except Exception:
            return Response({'error': 'Profil prestataire introuvable'}, status=404)

        # Calcul dynamique basé uniquement sur les réservations terminées et les services créés
        points = points_fidelite_prestataire(prest)

        if points < 50:
            niveau = 'bronze'
        elif points < 100:
            niveau = 'or'
        else:
            niveau = 'platine'

        NIVEAUX = {
            'bronze':  {'label': 'Bronze',  'min': 0,  'next': 50,  'color': '#92400e', 'icon': 'bi-award-fill'},
            'or':      {'label': 'Or',      'min': 50, 'next': 100, 'color': '#d97706', 'icon': 'bi-trophy-fill'},
            'platine': {'label': 'Platine', 'min': 100,'next': None,'color': '#6366f1', 'icon': 'bi-gem'},
        }
        niveau_info = NIVEAUX.get(niveau, NIVEAUX['bronze'])

        # Code promo : disponible à partir de 50 points (niveau Or+), à usage unique
        SEUIL_CODE_PROMO = 50
        code_promo_disponible = (points >= SEUIL_CODE_PROMO) and not prest.code_promo_utilise
        code_promo_utilise = prest.code_promo_utilise

        # Générer un code promo déterministe (non secret, juste un identifiant lisible)
        import hashlib
        code_promo = None
        if code_promo_disponible or code_promo_utilise:
            raw = f"PROMO-{prest.id}-{prest.user.username}"
            code_promo = "FIDELITE-" + hashlib.md5(raw.encode()).hexdigest()[:8].upper()

        return Response({
            'points': points,
            'niveau': niveau,
            'niveau_label': niveau_info['label'],
            'niveau_color': niveau_info['color'],
            'niveau_icon': niveau_info['icon'],
            'next_level_points': niveau_info['next'],
            'progress_pct': min(100, round((points / (niveau_info['next'] or points or 1)) * 100)) if niveau_info['next'] else 100,
            'historique': [],
            'code_promo': code_promo,
            'code_promo_disponible': code_promo_disponible,
            'code_promo_utilise': code_promo_utilise,
            'seuil_code_promo': SEUIL_CODE_PROMO,
        })
    else:
        # Client points calculation
        try:
            client = request.user.client_profile
        except Exception:
            return Response({'error': 'Profil client introuvable'}, status=404)

        points = Reservation.objects.filter(client=client, statut='terminee').count()

        # Client levels: Bronze < 5, Or < 10, Platine >= 10
        if points < 5:
            niveau = 'bronze'
        elif points < 10:
            niveau = 'or'
        else:
            niveau = 'platine'

        NIVEAUX = {
            'bronze':  {'label': 'Bronze',  'min': 0,  'next': 5,  'color': '#92400e', 'icon': 'bi-award-fill'},
            'or':      {'label': 'Or',      'min': 5,  'next': 10, 'color': '#d97706', 'icon': 'bi-trophy-fill'},
            'platine': {'label': 'Platine', 'min': 10, 'next': None, 'color': '#6366f1', 'icon': 'bi-gem'},
        }
        niveau_info = NIVEAUX.get(niveau, NIVEAUX['bronze'])

        return Response({
            'points': points,
            'niveau': niveau,
            'niveau_label': niveau_info['label'],
            'niveau_color': niveau_info['color'],
            'niveau_icon': niveau_info['icon'],
            'next_level_points': niveau_info['next'],
            'progress_pct': min(100, round((points / (niveau_info['next'] or points or 1)) * 100)) if niveau_info['next'] else 100,
            'historique': [],
            'code_promo': None,
            'code_promo_disponible': False,
            'code_promo_utilise': False,
            'seuil_code_promo': None,
        })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def appliquer_code_promo(request):
    """Applique un code promo de fidélité sur une réservation. Usage unique."""
    try:
        prest = request.user.prestataire_profile
    except Exception:
        return Response({'error': 'Réservé aux prestataires'}, status=403)

    if prest.code_promo_utilise:
        return Response({'error': 'Votre code promo a déjà été utilisé.'}, status=400)

    reservation_id = request.data.get('reservation_id')
    code = request.data.get('code', '').strip().upper()

    # Vérifier le code
    import hashlib
    raw = f"PROMO-{prest.id}-{prest.user.username}"
    expected_code = "FIDELITE-" + hashlib.md5(raw.encode()).hexdigest()[:8].upper()

    if code != expected_code:
        return Response({'error': 'Code promo invalide.'}, status=400)

    # Vérifier les points
    points = points_fidelite_prestataire(prest)
    if points < 50:
        return Response({'error': 'Vous n\'avez pas encore assez de points pour ce code promo (min. 50 points).'}, status=403)

    reservation = None
    if reservation_id:
        try:
            # Uniquement une réservation encore en cours (fonds pas encore libérés)
            reservation = Reservation.objects.get(
                id=reservation_id, service__prestataire=prest,
                statut__in=['en_attente_paiement', 'confirmee', 'en_cours'])
        except (Reservation.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'Réservation introuvable ou déjà terminée.'}, status=404)

    from django.db import transaction
    with transaction.atomic():
        # Consommation atomique : deux requêtes simultanées ne peuvent pas utiliser le code deux fois
        if not Prestataire.objects.filter(pk=prest.pk, code_promo_utilise=False).update(code_promo_utilise=True):
            return Response({'error': 'Votre code promo a déjà été utilisé.'}, status=400)
        if reservation:
            reservation.code_promo_applique = True
            reservation.save(update_fields=['code_promo_applique'])

    # Notifier le prestataire
    create_notification(
        prest.user,
        "✅ Votre code promo fidélité a été appliqué ! Vous bénéficiez d'une réduction de 10% de frais de commission sur cette réservation.",
        'system'
    )

    return Response({'ok': True, 'message': 'Code promo appliqué avec succès. Réduction de 10% sur les frais de commission.'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ajouter_points(request):
    """Mock/No-op pour ajouter des points (calculés dynamiquement désormais)."""
    return Response({'ok': True, 'message': 'Les points de fidélité sont désormais gérés de manière dynamique.'})


# ── RAPPORT PDF ADMIN ─────────────────────────────────────────
from django.http import HttpResponse
from django.utils import timezone
import datetime

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([ChatbotRateThrottle])
def chatbot_view(request):
    """
    Chatbot IA (Ollama / Groq) qui a accès aux données des prestataires et services 
    pour aider les clients à trouver les meilleures options, avec un fallback de simulation.
    """
    user_message = request.data.get('message') if request.method == 'POST' else request.query_params.get('message')
    if not user_message and request.method == 'POST':
        user_message = request.query_params.get('message')
    if not user_message:
        return Response({'error': 'Message requis'}, status=400)
    # Limite la taille (coût de l'API IA et abus)
    user_message = str(user_message)[:1000]


    # 1. Contexte de la plateforme pour l'IA : mis en cache 5 min (avant, TOUS les
    #    prestataires et services étaient rechargés à chaque message, avec une
    #    boucle quadratique, alors que seuls 5 000 caractères étaient utilisés).
    try:
        from django.core.cache import cache
        context_data = cache.get('chatbot_contexte')
        if context_data is None:
            from django.db.models import Avg, Prefetch
            prestataires = (Prestataire.objects.select_related('user')
                            .filter(user__is_active=True, user__is_staff=False)
                            .annotate(avg_note=Avg('services__reservations__evaluation__note'))
                            .prefetch_related(Prefetch('services', queryset=Service.objects.only(
                                'id', 'nom', 'prix', 'description', 'prestataire_id')))
                            .order_by('-avg_note')[:60])

            context_data = "Voici les prestataires et services actuellement disponibles sur Service Market Togo :\n\n"
            for p in prestataires:
                avg_note = p.avg_note
                context_data += f"PRESTATAIRE: {p.user.get_full_name() or p.user.username} (ID prestataire: {p.id})\n"
                context_data += f"- Spécialité: {p.specialite}\n"
                context_data += f"- Note moyenne: {round(avg_note, 1) if avg_note is not None else 'Nouveau (pas encore de notes)'}/5\n"
                context_data += "- Services proposés:\n"
                for s in list(p.services.all())[:5]:
                    context_data += f"  * {s.nom} (ID service: {s.id}) : {s.prix} FCFA (Description: {(s.description or '')[:50]}...)\n"
                context_data += "\n"
                if len(context_data) > 6000:
                    break
            cache.set('chatbot_contexte', context_data, 300)

        # System Prompt
        system_prompt = (
            "Tu es 'SM-Assistant', l'IA officielle de Service Market Togo. "
            "Ton but est d'aider les utilisateurs à trouver les meilleurs prestataires de services, de diagnostiquer leurs pannes, d'estimer les tarifs de travaux à Lomé, et de répondre à toutes leurs questions sur le fonctionnement de la plateforme.\n"
            "Sois poli, professionnel et réponds en français de manière concise.\n"
            "Si un utilisateur demande qui est le meilleur, regarde les notes moyennes.\n"
            "Donne toujours les prix des services et suggère de réserver directement sur la plateforme.\n"
            "IMPORTANT: Utilise des liens au format Markdown pour guider l'utilisateur vers des éléments de la plateforme :\n"
            "- Pour un service: [Nom du service](/services/ID)\n"
            "- Pour le profil d'un prestataire: [Nom du prestataire](/prestataire/ID)\n"
            "- Pour la carte: [Carte des ateliers](/ateliers)\n"
            "- Pour l'inscription Pro: [Espace Pro](/inscription-prestataire)\n\n"
            "DIRECTIVES SPÉCIFIQUES :\n"
            "1. DIAGNOSTIC DE PANNE : Si l'utilisateur décrit un problème technique (ex: clim en panne, fuite d'eau, court-circuit), propose un diagnostic rapide en citant 2 ou 3 causes possibles, donne des consignes de sécurité immédiates (ex: couper l'électricité ou l'arrivée d'eau), conseille le corps de métier adapté et propose les services correspondants disponibles sur la plateforme.\n"
            "2. ESTIMATION DE BUDGET : Si l'utilisateur demande le prix de travaux, donne une estimation réaliste en FCFA (basée sur le coût habituel de la main d'œuvre et des fournitures à Lomé), explique les facteurs influençant le tarif, et liste les prestataires recommandés avec des liens directs.\n\n"
            "FONCTIONNEMENT DE LA PLATEFORME À CONNAÎTRE :\n"
            "- PAIEMENTS ET SÉQUESTRE 🔒 : Les paiements s'effectuent par T-Money ou Flooz. L'argent est bloqué en séquestre et n'est versé au prestataire que lorsque le client valide la fin des travaux. En cas de désaccord, un admin intervient pour arbitrer.\n"
            "- DEVENIR PRESTATAIRE 💼 : Créer un compte via l'Espace Pro, ajouter ses services et tarifs, et passer la vérification KYC.\n"
            "- KYC / VÉRIFICATION 🛡️ : Validation biométrique via Smile Identity (photo CNI/Passeport + selfie vidéo liveness check) pour éviter les arnaques.\n"
            "- PROGRAMME FIDÉLITÉ ⭐ : Chaque commande rapporte des points de fidélité convertibles en remises.\n"
            "- ABONNEMENTS PRO : Les artisans choisissent des formules (Standard, Pro, Prestige) pour augmenter leur visibilité, créer des ateliers sur la carte des ateliers, etc."
        )

        bot_reply = None

        # 2. Déterminer quel LLM appeler (Ollama ou Groq)
        #
        # AVANT : `USE_OLLAMA = ... or not GROQ_API_KEY` forçait une tentative
        # Ollama (http://localhost:11434) dès que GROQ_API_KEY n'était pas
        # configuré — ce qui est TOUJOURS le cas sur Render, qui n'héberge
        # aucun serveur Ollama local. Résultat : chaque message attendait
        # ~15s (timeout de connexion), échouait silencieusement, puis
        # retombait sur le mode simulation par mots-clés. C'est très
        # probablement pourquoi le chatbot semblait "donner toujours les
        # mêmes réponses" : le vrai LLM n'était jamais réellement appelé.
        #
        # Désormais : Ollama n'est tenté que si explicitement activé
        # (USE_OLLAMA=1), Groq est utilisé sinon dès que GROQ_API_KEY est
        # configuré, et on ne perd plus de temps à tenter Ollama "par défaut".
        GROQ_API_KEY = config('GROQ_API_KEY', default='')
        MISTRAL_API_KEY = config('MISTRAL_API_KEY', default='')
        USE_OLLAMA = config('USE_OLLAMA', default=False, cast=bool)

        if not USE_OLLAMA and not GROQ_API_KEY and not MISTRAL_API_KEY:
            logger.warning(
                "chatbot_view: ni GROQ_API_KEY, ni MISTRAL_API_KEY, ni USE_OLLAMA=1 ne sont configurés. "
                "Le chatbot va systématiquement répondre en mode simulation "
                "(réponses par mots-clés), jamais via un vrai LLM."
            )

        # A. Tentative avec Ollama (local) — uniquement si explicitement activé
        if USE_OLLAMA:
            ollama_base_url = config('OLLAMA_BASE_URL', default='http://localhost:11434')
            ollama_model = config('OLLAMA_MODEL', default='mistral')
            
            logger.info(f"Tentative d'appel Ollama ({ollama_model}) sur {ollama_base_url}...")
            try:
                response = requests.post(
                    f"{ollama_base_url}/api/chat",
                    json={
                        "model": ollama_model,
                        "messages": [
                            {"role": "system", "content": f"{system_prompt}\n\nDONNÉES DE LA PLATEFORME :\n{context_data[:5000]}"},
                            {"role": "user", "content": user_message}
                        ],
                        "stream": False,
                        "options": {
                            "temperature": 0.6
                        }
                    },
                    timeout=15
                )
                if response.status_code == 200:
                    bot_reply = response.json().get('message', {}).get('content', '')
                else:
                    logger.warning(f"Ollama a retourné une erreur {response.status_code}: {response.text}")
            except Exception as e:
                logger.warning(f"Impossible de joindre Ollama: {str(e)}")

        # B. Tentative avec Groq (cloud) si Ollama n'a pas répondu ou n'est pas configuré
        if not bot_reply and GROQ_API_KEY:
            base_url = "https://api.groq.com/openai/v1"
            url = f"{base_url}/chat/completions"
            headers = {
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": "llama-3.3-70b-versatile",
                "messages": [
                    {"role": "system", "content": f"{system_prompt}\n\nDONNÉES DE LA PLATEFORME :\n{context_data[:5000]}"},
                    {"role": "user", "content": user_message}
                ],
                "temperature": 0.6,
                "max_tokens": 1024
            }
            
            logger.info(f"Appel Groq pour message: {user_message[:50]}...")
            try:
                response = requests.post(url, headers=headers, json=payload, timeout=15)
                if response.status_code == 200:
                    bot_reply = response.json()['choices'][0]['message']['content']
                else:
                    logger.error(f"Groq API Error {response.status_code}: {response.text}")
            except Exception as e:
                logger.error(f"Erreur d'appel Groq: {str(e)}")

        # C. Tentative avec Mistral (cloud) si les autres ne sont pas configurés
        if not bot_reply and MISTRAL_API_KEY:
            base_url = "https://api.mistral.ai/v1"
            url = f"{base_url}/chat/completions"
            headers = {
                "Authorization": f"Bearer {MISTRAL_API_KEY}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": config('MISTRAL_MODEL', default='open-mistral-7b'),
                "messages": [
                    {"role": "system", "content": f"{system_prompt}\n\nDONNÉES DE LA PLATEFORME :\n{context_data[:5000]}"},
                    {"role": "user", "content": user_message}
                ],
                "temperature": 0.6,
                "max_tokens": 1024
            }
            
            logger.info(f"Appel Mistral pour message: {user_message[:50]}...")
            try:
                response = requests.post(url, headers=headers, json=payload, timeout=15)
                if response.status_code == 200:
                    bot_reply = response.json()['choices'][0]['message']['content']
                else:
                    logger.error(f"Mistral API Error {response.status_code}: {response.text}")
            except Exception as e:
                logger.error(f"Erreur d'appel Mistral: {str(e)}")

        # C. Fallback Simulation (si aucun LLM n'est opérationnel ou disponible)
        if not bot_reply:
            logger.info("Utilisation du mode simulation (fallback local)")
            
            # Helper local pour normaliser les accents et ponctuations
            def normalize_text(text):
                import unicodedata
                if not text:
                    return ""
                normalized = unicodedata.normalize('NFD', text)
                stripped = "".join(c for c in normalized if unicodedata.category(c) != 'Mn')
                return stripped.lower().replace('-', ' ').replace("'", ' ')

            user_msg_norm = normalize_text(user_message)

            def tokenize(text):
                return [w for w in text.split(' ') if len(w) >= 3]

            def word_root_match(a, b):
                """Tolère les variations grammaticales/dérivées d'un même mot
                (singulier/pluriel, ou formes dérivées comme
                peinture/peintre/peintures, plombier/plomberie,
                coiffeur/coiffure, électricien/électricité...) en comparant
                le préfixe commun des deux mots plutôt qu'une égalité stricte
                ou une simple inclusion de sous-chaîne. Cela évite d'avoir à
                lister manuellement chaque variante pour chaque catégorie :
                dès qu'une nouvelle catégorie est créée (ex: 'Peinture'), les
                recherches 'peintre', 'peintres', 'peinturer', etc. la
                retrouvent automatiquement."""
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
                # Préfixe commun suffisamment long (>=5 lettres), ou l'un des
                # deux mots est presque entièrement contenu dans l'autre.
                return common >= 5 or (common >= 4 and common >= shortest - 1)

            def texte_correspond_a(mot_reference_norm, texte_norm, mots_texte):
                """Vrai si `mot_reference_norm` (ex: nom de catégorie/service
                normalisé) correspond au texte utilisateur, soit par
                inclusion directe, soit via une racine commune avec l'un des
                mots du message (tolère les variations grammaticales)."""
                if not mot_reference_norm:
                    return False
                if mot_reference_norm in texte_norm or texte_norm in mot_reference_norm:
                    return True
                # Le nom de référence peut contenir plusieurs mots (ex:
                # "reparation ordinateur") : on compare chaque mot séparément.
                for mot_ref in mot_reference_norm.split(' '):
                    if len(mot_ref) < 4:
                        continue
                    if any(word_root_match(mot_ref, w) for w in mots_texte):
                        return True
                return False

            user_msg_words = tokenize(user_msg_norm)
            
            # 1. Check if greeting or generic request
            is_greeting = any(w in user_msg_norm for w in ["bonjour", "salut", "hello", "coucou", "hi", "bonsoir", "hey", "yo"])
            
            # 2. Check common small talk / helper patterns
            small_talk_reply = ""
            if any(w in user_msg_norm for w in ["qui es tu", "ton nom", "tu es qui", "role", "assistant", "chatbot", "bot"]):
                small_talk_reply = (
                    "Je suis **SM-Assistant**, l'assistant virtuel officiel de *Service Market Togo* ! 🤖\n\n"
                    "Mon rôle est de vous guider pour trouver des prestataires de confiance, localiser leurs ateliers ou vous aider à effectuer vos réservations."
                )
            elif any(w in user_msg_norm for w in ["ca va", "comment vas tu", "tu vas bien", "comment ca va", "comment tu vas"]):
                small_talk_reply = (
                    "Je vais super bien, merci de demander ! 😊 Et vous, comment puis-je vous aider aujourd'hui sur la plateforme ?"
                )
            elif any(w in user_msg_norm for w in ["merci", "thanks", "genial", "parfait", "super", "cool", "ok", "top"]):
                small_talk_reply = (
                    "Avec grand plaisir ! N'hésitez pas si vous avez besoin d'autres renseignements. 😊"
                )
            elif any(w in user_msg_norm for w in ["comment ca marche", "comment faire", "fonctionnement", "comment reserver", "etape", "guide", "reserver un service"]):
                small_talk_reply = (
                    "C'est très simple ! Voici comment faire :\n"
                    "1. Parcourez la liste des **[Services](/services)**.\n"
                    "2. Sélectionnez le service de votre choix et cliquez sur **Réserver**.\n"
                    "3. Choisissez le jour et l'heure souhaités.\n"
                    "4. Validez en effectuant votre paiement sécurisé."
                )
            elif any(w in user_msg_norm for w in ["payer", "paiement", "flooz", "tmoney", "momo", "sequestre", "argent", "tarif", "prix"]):
                small_talk_reply = (
                    "Sur Service Market Togo, tous les paiements s'effectuent via **T-Money** ou **Flooz** avec un système de **séquestre** 🔒 :\n"
                    "- Les fonds sont conservés en sécurité par la plateforme lors de la réservation.\n"
                    "- L'argent n'est libéré et versé au prestataire que lorsque vous confirmez la fin des travaux !"
                )
            elif any(w in user_msg_norm for w in ["devenir prestataire", "devenir artisan", "inscription pro", "creer compte pro", "vendre service", "inscription artisan"]):
                small_talk_reply = (
                    "Pour devenir prestataire sur Service Market Togo :\n"
                    "1. Inscrivez-vous sur l'**[Espace Pro](/inscription-prestataire)**.\n"
                    "2. Renseignez votre profil, spécialités et tarifs.\n"
                    "3. Soumettez votre dossier de vérification biométrique (KYC) pour obtenir le badge certifié et rassurer vos clients !"
                )
            elif any(w in user_msg_norm for w in ["kyc", "securite", "arnaque", "verification", "biometrique", "identite", "smile identity", "securise"]):
                small_talk_reply = (
                    "Nous prenons la sécurité très au sérieux 🛡️ :\n"
                    "- **Smile Identity** : Tous nos prestataires doivent passer une vérification biométrique (pièce d'identité officielle + selfie vidéo en temps réel).\n"
                    "- **Escrow / Séquestre** : Vos fonds sont bloqués et ne sont versés à l'artisan que lorsque vous confirmez la réussite de la prestation.\n"
                    "- **Résolution des litiges** : En cas de problème, le support administrateur arbitre de manière impartiale."
                )
            elif any(w in user_msg_norm for w in ["abonnement", "prestige", "pro", "premium", "formule"]):
                small_talk_reply = (
                    "Les artisans sur Service Market Togo ont accès à trois formules d'abonnement :\n"
                    "- **Standard** : Fonctionnalités de base.\n"
                    "- **Pro** : Visibilité accrue dans les résultats et frais de commission réduits.\n"
                    "- **Prestige** : Positionnement en tête de liste, badge premium, et possibilité d'organiser des ateliers géolocalisés sur la carte."
                )
            elif any(w in user_msg_norm for w in ["point", "points", "fidelite", "remise", "reduction", "bonus"]):
                small_talk_reply = (
                    "Chaque commande effectuée sur Service Market vous rapporte des **points de fidélité** ⭐ !\n"
                    "Ces points s'accumulent sur votre compte et peuvent être convertis en remises immédiates pour vos prochaines prestations."
                )

            # Synonymes des catégories courantes au Togo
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

            # 3. Match categories
            from service.models import Categorie
            # Données pour le mode simulation (requêtes faites seulement si aucune IA n'a répondu)
            services = Service.objects.select_related('prestataire__user', 'categorie')[:500]
            prestataires = Prestataire.objects.select_related('user').filter(user__is_active=True)[:300]
            categories_list = Categorie.objects.all()
            matching_categories = []
            for c in categories_list:
                c_nom_norm = normalize_text(c.nom)
                is_match = texte_correspond_a(c_nom_norm, user_msg_norm, user_msg_words)
                
                if not is_match:
                    for base_cat, syns in CATEGORY_SYNONYMS.items():
                        if base_cat in c_nom_norm or c_nom_norm in base_cat:
                            if any(syn in user_msg_norm for syn in syns):
                                is_match = True
                                break
                if is_match:
                    matching_categories.append(c)

            # 4. Match services
            matching_services = []
            for s in services:
                s_nom_norm = normalize_text(s.nom)
                s_cat_norm = normalize_text(s.categorie.nom if s.categorie else "")
                is_match = (
                    texte_correspond_a(s_nom_norm, user_msg_norm, user_msg_words)
                    or texte_correspond_a(s_cat_norm, user_msg_norm, user_msg_words)
                )
                
                if not is_match:
                    for base_cat, syns in CATEGORY_SYNONYMS.items():
                        if base_cat in s_cat_norm or s_cat_norm in base_cat:
                            if any(syn in user_msg_norm for syn in syns):
                                is_match = True
                                break
                if is_match:
                    matching_services.append(s)

            # 5. Match prestataires
            matching_prestataires = []
            for p in prestataires:
                p_name_norm = normalize_text(p.user.get_full_name() or p.user.username)
                p_spec_norm = normalize_text(p.specialite or "")
                is_match = (
                    (p_name_norm and p_name_norm in user_msg_norm)
                    or texte_correspond_a(p_spec_norm, user_msg_norm, user_msg_words)
                )
                
                if not is_match and p_spec_norm:
                    for base_cat, syns in CATEGORY_SYNONYMS.items():
                        if base_cat in p_spec_norm or p_spec_norm in base_cat:
                            if any(syn in user_msg_norm for syn in syns):
                                is_match = True
                                break
                if is_match:
                    matching_prestataires.append(p)

            # 6. Match ateliers
            matching_ateliers = []
            if any(w in user_msg_norm for w in ["atelier", "carte", "map", "geoloc", "adresse", "localisation", "situer"]):
                from service.models import Atelier
                matching_ateliers = list(Atelier.objects.filter(est_actif=True).select_related('prestataire__user')[:20])

            # Generate reply
            reply = ""
            if small_talk_reply:
                reply += small_talk_reply + "\n\n"
            elif is_greeting:
                reply += "Bonjour ! Comment puis-je vous aider aujourd'hui ? 🤖\n\n"
            
            if matching_services:
                reply += "J'ai trouvé ces **services** sur la plateforme correspondant à votre demande :\n"
                for s in matching_services[:3]:
                    p_name = s.prestataire.user.get_full_name() or s.prestataire.user.username
                    reply += f"- **[{s.nom}](/services/{s.id})** proposé par *[{p_name}](/prestataire/{s.prestataire.id})* à **{int(s.prix)} FCFA**\n"
                reply += "\n"

            if matching_prestataires:
                reply += "Voici les **prestataires** correspondants à votre recherche :\n"
                for p in matching_prestataires[:3]:
                    p_name = p.user.get_full_name() or p.user.username
                    note_str = f"★ {round(p.avg_note, 1)}/5" if p.avg_note is not None else "nouveau"
                    reply += f"- **[{p_name}](/prestataire/{p.id})** ({p.specialite or 'Prestataire'}) - Note: {note_str}\n"
                reply += "\n"

            if matching_ateliers:
                reply += "Vous pouvez localiser nos professionnels sur la **[Carte des ateliers](/ateliers)**.\n"
                reply += "Voici quelques ateliers proches de chez vous :\n"
                for a in matching_ateliers[:2]:
                    p_name = a.prestataire.user.get_full_name() or a.prestataire.user.username
                    reply += f"- **{a.nom}** (Adresse: {a.adresse}) par *[{p_name}](/prestataire/{a.prestataire.id})*\n"
                reply += "\n"

            if matching_categories and not matching_services:
                if len(matching_categories) == 1:
                    reply += (
                        f"Nous n'avons pas encore de service proposé dans la catégorie "
                        f"**{matching_categories[0].nom}** sur la plateforme pour le moment. 🙏\n\n"
                    )
                else:
                    noms = ", ".join(c.nom for c in matching_categories[:3])
                    reply += (
                        f"Nous n'avons pas encore de service proposé dans ces catégories "
                        f"({noms}) sur la plateforme pour le moment. 🙏\n\n"
                    )

            # If no matches found or it was just a generic greeting/small talk
            if not reply or (is_greeting and not matching_services and not matching_prestataires and not matching_ateliers and not small_talk_reply):
                if not reply:
                    reply += "Je suis **SM-Assistant**, à votre écoute ! 🤖\n\n"
                reply += (
                    "Pour vous orienter sur la plateforme :\n"
                    "- 🛠️ Parcourir tous les **[Services](/services)**\n"
                    "- 📍 Situer les artisans sur la **[Carte des ateliers](/ateliers)**\n"
                    "- 🤝 Découvrir la liste des **[Prestataires](/prestataires)**\n\n"
                    "Quelques recherches populaires :\n"
                    "- **[Plomberie](/services?q=plomberie)** | **[Électricité](/services?q=électricité)** | **[Ménage](/services?q=ménage)**"
                )

            return Response({'reply': reply})

        return Response({'reply': bot_reply})

    except Exception as e:
        logger.error(f"Chatbot Exception: {str(e)}", exc_info=True)
        return Response({'reply': "Désolé, je rencontre une petite difficulté technique. N'hésitez pas à réécrire dans quelques instants !"})


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def prestataire_profil(request):
    """Retrieves or patches the connected provider's profile (including workshop information)"""
    try:
        prest = request.user.prestataire_profile
    except Prestataire.DoesNotExist:
        return Response({'error': 'Profil prestataire non trouvé.'}, status=403)

    if request.method == 'GET':
        return Response(PrestataireSerializer(prest, context={'request': request}).data)

    elif request.method == 'PATCH':
        serializer = PrestataireSerializer(prest, data=request.data, partial=True, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)