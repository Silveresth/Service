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
import re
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

def _client_connecte(request):
    """Profil client de l'utilisateur, uniquement en mode client (la fidélité est réservée aux clients)."""
    if getattr(request.user, 'type_compte', '') != 'client':
        return None
    return Client.objects.filter(user=request.user).first()


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def mes_points_fidelite(request):
    """Points, niveau et récompenses du client connecté (programme réservé aux clients)."""
    from ..fidelite import resume
    client = _client_connecte(request)
    if not client:
        return Response({'disponible': False, 'error': 'Le programme de fidélité est réservé aux clients.'}, status=403)
    return Response({'disponible': True, **resume(client)})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def appliquer_code_promo(request):
    """Ancien code promo prestataire : le programme de fidélité est désormais réservé aux clients."""
    return Response({'error': 'Le programme de fidélité est réservé aux clients.'}, status=403)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ajouter_points(request):
    """Les points ne s'ajoutent pas à la main : ils viennent de l'activité réelle du client."""
    return Response({'ok': True, 'message': 'Les points de fidélité sont désormais gérés de manière dynamique.'})


# ── RAPPORT PDF ADMIN ─────────────────────────────────────────
from django.http import HttpResponse
from django.utils import timezone
import datetime


_PICTOS = re.compile('[\U0001F000-\U0001FAFF\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\uFE0F\u200D]')


def nettoyer_reponse(texte):
    """Réponse de l'assistant sans émojis ni espaces superflus, longueur bornée."""
    texte = _PICTOS.sub('', str(texte or ''))
    texte = re.sub(r'[ \t]+', ' ', texte)
    texte = re.sub(r' *\n *', '\n', texte)
    texte = re.sub(r'\n{3,}', '\n\n', texte).strip()
    return texte[:3000]


# Langues de l'application → langue des réponses de l'assistant
LANGUES_ASSISTANT = {'fr': 'français', 'en': 'anglais', 'ee': 'éwé (avec des mots simples ; en cas de doute, ajoute la traduction française)',
                     'kbp': 'kabiyè (avec des mots simples ; en cas de doute, ajoute la traduction française)'}


def historique_conversation(brut, maximum=10):
    """Derniers échanges envoyés par l'application : [{role: user|assistant, content}], bornés."""
    if not isinstance(brut, list):
        return []
    propres = []
    for m in brut[-maximum:]:
        if not isinstance(m, dict) or m.get('role') not in ('user', 'assistant'):
            continue
        texte = str(m.get('content') or '').strip()[:1200]
        if texte:
            propres.append({'role': m['role'], 'content': texte})
    # La conversation envoyée au modèle commence toujours par l'utilisateur
    while propres and propres[0]['role'] != 'user':
        propres.pop(0)
    return propres


def mots_cles(texte):
    """Mots utiles d'une question (sans accents, 4 lettres et plus, sans mots vides)."""
    import unicodedata
    sans_accents = ''.join(c for c in unicodedata.normalize('NFD', texte.lower()) if unicodedata.category(c) != 'Mn')
    vides = {'pour', 'avec', 'dans', 'chez', 'besoin', 'cherche', 'voudrais', 'veux', 'quel', 'quelle', 'combien',
             'comment', 'est-ce', 'faire', 'mon', 'votre', 'notre', 'leur', 'bonjour', 'merci', 'svp', 'stp', 'plait'}
    return [m for m in re.findall(r'[a-z0-9]+', sans_accents) if len(m) >= 4 and m not in vides][:8]


def resultats_pertinents(question, historique):
    """Services, prestataires et produits de boutique qui correspondent à la question (et au fil récent)."""
    from commerce.models import Produit
    derniere = next((m['content'] for m in reversed(historique) if m['role'] == 'user'), '')
    mots = mots_cles(f'{question} {derniere}')
    if not mots:
        return ''
    # Racine des mots (plombier / plomberie, peintre / peinture…)
    racines = {m[:6] if len(m) > 6 else m for m in mots}
    filtre_service, filtre_produit = Q(), Q()
    for r in racines:
        filtre_service |= (Q(nom__icontains=r) | Q(categorie__nom__icontains=r) | Q(description__icontains=r)
                           | Q(prestataire__specialite__icontains=r))
        filtre_produit |= Q(nom__icontains=r) | Q(categorie__icontains=r) | Q(description__icontains=r)
    services = (Service.objects.filter(filtre_service, prestataire__user__is_active=True)
                .select_related('prestataire__user', 'categorie')
                .annotate(note=Avg('reservations__evaluation__note'))
                .order_by(F('note').desc(nulls_last=True))[:8])
    produits = (Produit.objects.filter(filtre_produit, est_disponible=True, boutique__statut='active')
                .select_related('boutique').order_by('prix')[:6])
    lignes = []
    for s in services:
        p = s.prestataire
        note = f'{round(s.note, 1)}/5' if s.note is not None else 'nouveau'
        lignes.append(f"- Service [{s.nom}](/services/{s.id}) : {int(s.prix)} FCFA, par [{p.user.get_full_name() or p.user.username}]"
                      f"(/prestataire/{p.id}) ({p.specialite or 'prestataire'}), note {note}")
    for pr in produits:
        lignes.append(f"- Produit en boutique « {pr.nom} » : {int(pr.prix)} FCFA ({pr.get_unite_display()}), "
                      f"boutique {pr.boutique.nom} à {pr.boutique.ville or 'Lomé'} (voir l'onglet [Boutique](/boutique))")
    return '\n'.join(lignes)


def contexte_utilisateur(user):
    """Ce que l'assistant sait de la personne connectée (pour personnaliser sans la questionner)."""
    nom = user.first_name or user.username
    role = {'prestataire': 'prestataire (artisan qui propose ses services)', 'client': 'client'}.get(
        getattr(user, 'type_compte', ''), getattr(user, 'type_compte', '') or 'utilisateur')
    lignes = [f"Personne connectée : {nom}, compte {role}."]
    resa = Reservation.objects.filter(client__user=user).select_related('service').order_by('-id').first() \
        if getattr(user, 'type_compte', '') == 'client' else None
    if resa:
        lignes.append(f"Sa dernière réservation : {resa.service.nom} (statut : {resa.get_statut_display()}).")
    return ' '.join(lignes)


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
    historique = historique_conversation(request.data.get('historique') if request.method == 'POST' else None)
    langue = LANGUES_ASSISTANT.get(str(request.data.get('langue') or 'fr')[:5], 'français')

    # 1. Contexte de la plateforme transmis à l'assistant (mis en cache 5 min).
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
            f"Sois chaleureux, précis et utile. Réponds en {langue}, de manière concise (150 mots maximum).\n"
            "Tiens compte de toute la conversation : ne repose pas une question déjà répondue, fais le lien avec les messages précédents.\n"
            "Si la demande est vague (ex : « j'ai un problème »), pose UNE question courte et ciblée (quoi, où, quand l'urgence) avant de recommander.\n"
            "Appuie-toi d'abord sur les RÉSULTATS PERTINENTS fournis : cite les services, prestataires et produits réels avec leurs liens et leurs prix. "
            "N'invente jamais un prestataire, un service, un produit ou un prix de la plateforme ; si rien ne correspond, dis-le et propose la recherche guidée ou une demande de devis.\n"
            "Style : phrases courtes, listes à puces quand il y a plusieurs éléments, mots importants en **gras**. "
            "N'utilise JAMAIS d'émojis ni de pictogrammes. Ne dis pas que tu es une IA ou un modèle de langage.\n"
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
            "- PAIEMENTS ET SÉQUESTRE : Les paiements s'effectuent par T-Money ou Flooz. L'argent est bloqué en séquestre et n'est versé au prestataire que lorsque le client valide la fin des travaux. En cas de désaccord, un admin intervient pour arbitrer.\n"
            "- DEVENIR PRESTATAIRE : Créer un compte via l'Espace Pro, ajouter ses services et tarifs, et passer la vérification KYC.\n"
            "- KYC / VÉRIFICATION : Validation biométrique via Smile Identity (photo CNI/Passeport + selfie vidéo liveness check) pour éviter les arnaques.\n"
            "- GRATUIT POUR LES CLIENTS : réserver, commander et demander une course sont gratuits et sans limite.\n"
            "- PROGRAMME FIDÉLITÉ : les prestations, avis, commandes et courses rapportent des points, échangeables contre des bons de livraison.\n"
            "- FORMULES (artisans, boutiques) : Essentiel gratuite (commission 10 % sur les prestations, 6 % sur les ventes), "
            "Pro à 3 000 F/mois ou 1 000 F/semaine (8 % et 4 %, plus de services et de produits, gros travaux), "
            "Entreprise à 20 000 F/mois pour les sociétés vérifiées (RCCM et NIF, 5 % et 3 %, gros travaux). "
            "Les livreurs gardent 85 % de chaque course. Un client peut aussi ouvrir sa boutique ou devenir livreur.\n"
            "- DEMANDE DE DEVIS : Le client décrit son besoin (photos possibles), plusieurs artisans proposent un prix, il choisit la meilleure offre.\n"
            "- BOUTIQUE : Onglet [Boutique](/boutique) : produits de toutes sortes vendus par des boutiques proches (matériel, outils, téléphonie, alimentation…). "
            "Commande avec retrait en boutique (code de retrait) ou livraison par un livreur. Tout utilisateur peut ouvrir sa boutique depuis son profil (« Ma boutique »).\n"
            "- LIVRAISON ET COURSES : Un client peut demander une course (récupérer ou livrer un objet) ; le prix dépend de la distance. "
            "Les livreurs vérifiés acceptent les courses dans l'Espace livreur ; le destinataire donne un code de livraison à l'arrivée.\n"
            "- CHAT : Client et prestataire discutent dans la messagerie de la réservation (texte, photos, notes vocales)."
        )
        system_prompt += "\n\n" + contexte_utilisateur(request.user)
        pertinents = resultats_pertinents(user_message, historique)
        donnees = (f"RÉSULTATS PERTINENTS POUR CETTE QUESTION :\n{pertinents}\n\n" if pertinents else
                   "RÉSULTATS PERTINENTS POUR CETTE QUESTION : aucun service ni produit ne correspond directement.\n\n")
        donnees += f"APERÇU DE LA PLATEFORME :\n{context_data[:4000]}"
        # Conversation complète transmise au modèle : consignes, données, échanges précédents, question
        messages_llm = ([{"role": "system", "content": f"{system_prompt}\n\nDONNÉES DE LA PLATEFORME :\n{donnees}"}]
                        + historique + [{"role": "user", "content": user_message}])

        bot_reply = None

        # 2. Fournisseur du modèle de langage : Ollama si USE_OLLAMA=1,
        #    sinon Groq puis Mistral selon les clés configurées.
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
                        "messages": messages_llm,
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
                "messages": messages_llm,
                "temperature": 0.5,
                "max_tokens": 700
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
                "messages": messages_llm,
                "temperature": 0.5,
                "max_tokens": 700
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
                    "Je suis **SM-Assistant**, l'assistant virtuel officiel de *Service Market Togo* ! \n\n"
                    "Mon rôle est de vous guider pour trouver des prestataires de confiance, localiser leurs ateliers ou vous aider à effectuer vos réservations."
                )
            elif any(w in user_msg_norm for w in ["ca va", "comment vas tu", "tu vas bien", "comment ca va", "comment tu vas"]):
                small_talk_reply = (
                    "Je vais super bien, merci de demander ! Et vous, comment puis-je vous aider aujourd'hui sur la plateforme ?"
                )
            elif any(w in user_msg_norm for w in ["merci", "thanks", "genial", "parfait", "super", "cool", "ok", "top"]):
                small_talk_reply = (
                    "Avec grand plaisir ! N'hésitez pas si vous avez besoin d'autres renseignements. "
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
                    "Sur Service Market Togo, tous les paiements s'effectuent via **T-Money** ou **Flooz** avec un système de **séquestre** :\n"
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
                    "Nous prenons la sécurité très au sérieux :\n"
                    "- **Smile Identity** : Tous nos prestataires doivent passer une vérification biométrique (pièce d'identité officielle + selfie vidéo en temps réel).\n"
                    "- **Escrow / Séquestre** : Vos fonds sont bloqués et ne sont versés à l'artisan que lorsque vous confirmez la réussite de la prestation.\n"
                    "- **Résolution des litiges** : En cas de problème, le support administrateur arbitre de manière impartiale."
                )
            elif any(w in user_msg_norm for w in ["abonnement", "entreprise", "premium", "formule", "commission"]):
                small_talk_reply = (
                    "Pour les clients, tout est **gratuit et sans limite**. Pour ceux qui vendent :\n"
                    "- **Essentiel** (gratuit) : 10 % de commission sur les prestations, 6 % sur les ventes en boutique.\n"
                    "- **Pro** (3 000 F/mois ou 1 000 F/semaine) : 8 % et 4 %, plus de services et de produits, accès aux gros travaux.\n"
                    "- **Entreprise** (20 000 F/mois, sociétés vérifiées) : 5 % et 3 %, sans limite.\n"
                    "Les livreurs gardent 85 % de chaque course."
                )
            elif any(w in user_msg_norm for w in ["point", "points", "fidelite", "remise", "reduction", "bonus"]):
                small_talk_reply = (
                    "Chaque prestation terminée, avis, commande ou course livrée vous rapporte des **points de fidélité**.\n"
                    "Échangez-les dans « Mes récompenses » contre des **bons de livraison**, déduits automatiquement de vos prochaines livraisons."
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
            prestataires = (Prestataire.objects.select_related('user').filter(user__is_active=True)
                            .annotate(avg_note=Avg('services__reservations__evaluation__note'))[:300])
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
                reply += "Bonjour ! Comment puis-je vous aider aujourd'hui ? \n\n"
            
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
                        f"**{matching_categories[0].nom}** sur la plateforme pour le moment. \n\n"
                    )
                else:
                    noms = ", ".join(c.nom for c in matching_categories[:3])
                    reply += (
                        f"Nous n'avons pas encore de service proposé dans ces catégories "
                        f"({noms}) sur la plateforme pour le moment. \n\n"
                    )

            # If no matches found or it was just a generic greeting/small talk
            if not reply or (is_greeting and not matching_services and not matching_prestataires and not matching_ateliers and not small_talk_reply):
                if not reply:
                    reply += "Je suis **SM-Assistant**, à votre écoute ! \n\n"
                reply += (
                    "Pour vous orienter sur la plateforme :\n"
                    "- Parcourir tous les **[Services](/services)**\n"
                    "- Situer les artisans sur la **[Carte des ateliers](/ateliers)**\n"
                    "- Découvrir la liste des **[Prestataires](/prestataires)**\n\n"
                    "Quelques recherches populaires :\n"
                    "- **[Plomberie](/services?q=plomberie)** | **[Électricité](/services?q=électricité)** | **[Ménage](/services?q=ménage)**"
                )

            return Response({'reply': nettoyer_reponse(reply)})

        return Response({'reply': nettoyer_reponse(bot_reply)})

    except Exception as e:
        logger.error(f"Chatbot Exception: {str(e)}", exc_info=True)
        return Response({'reply': "Je rencontre une difficulté technique. Réessayez dans quelques instants."})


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


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def download_apk(request):
    """Redirige vers l'URL Cloudinary de la dernière version APK active.
    GET /api/download-apk/          → redirect 302 vers le fichier
    GET /api/download-apk/?info=1   → JSON { version, url, notes, telechargements }"""
    from ..models import VersionAPK

    apk = VersionAPK.objects.filter(actif=True).order_by('-date_publication').first()
    if not apk or not apk.fichier:
        return Response(
            {'error': "Aucune version de l'APK n'est disponible pour le moment."},
            status=status.HTTP_404_NOT_FOUND
        )

    info_only = request.query_params.get('info', '').strip()
    if info_only in ('1', 'true', 'yes'):
        return Response({
            'version': apk.version,
            'url': apk.fichier.url,
            'notes': apk.notes,
            'telechargements': apk.telechargements,
            'date_publication': apk.date_publication,
        })

    # Incrémenter le compteur de téléchargements de façon atomique
    VersionAPK.objects.filter(pk=apk.pk).update(telechargements=F('telechargements') + 1)

    from django.shortcuts import redirect
    return redirect(apk.fichier.url)