"""Paiements Mobile Money (PayGate Global), séquestre et retraits.

Principes de sécurité appliqués (bonnes pratiques PSP / OWASP) :
  * Le montant facturé est TOUJOURS calculé côté serveur (jamais envoyé par l'app).
  * Un paiement n'est confirmé qu'après vérification serveur-à-serveur auprès de
    PayGate (API de statut), jamais sur la seule foi d'un callback.
  * Le callback exige un secret partagé (comparaison à temps constant).
  * Toute confirmation est idempotente et exécutée sous verrou de ligne.
  * En mode simulation (tests), aucun retrait d'argent réel n'est possible.
"""
import logging
import uuid

from django.db import transaction
from django.db.models import F, Q
from django.conf import settings
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from rest_framework import viewsets, permissions
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..models import Client, Prestataire, Reservation, Paiement, DemandeRetrait
from ..serializers import DemandeRetraitSerializer, PaiementSerializer
from ..utils import (
    normaliser_telephone_togo, normaliser_reseau, valider_montant_fcfa, paiements_simules,
    secret_egal, verifier_statut_paygate, demander_paiement_paygate,
)
from ..utils_notifications import create_notification
from .helpers import (
    expirer_abonnement_si_necessaire, get_souscription_valide,
    enregistrer_paiement_abonnement, PaiementRateThrottle,
)

logger = logging.getLogger(__name__)

COUT_ABONNEMENT = {'pro': 5000, 'prestige': 15000}
COUT_PACK_DRIVE = 1500


def _taux_commission(prestataire):
    """Commission plateforme selon l'abonnement : Gratuit 10 %, Pro 3 %, Prestige 0 %."""
    return {'pro': 0.03, 'prestige': 0.0}.get(prestataire.type_abonnement, 0.10)


def _valider_coordonnees_paiement(request):
    """Retourne (telephone, reseau, None) ou (None, None, Response d'erreur)."""
    telephone = normaliser_telephone_togo(request.data.get('phone_number'))
    if not telephone:
        return None, None, Response({"error": "Numéro Mobile Money invalide (8 chiffres, ex : 90 00 00 00)."}, status=400)
    reseau = normaliser_reseau(request.data.get('network'))
    if not reseau:
        return None, None, Response({"error": "Réseau invalide : choisissez Flooz ou T-Money."}, status=400)
    return telephone, reseau, None


# ── Confirmation (idempotente) d'un paiement ────────────────────────────────
def appliquer_confirmation_paiement(paiement_id):
    """Marque le paiement confirmé et applique son effet métier (réservation
    confirmée, abonnement activé, solde rechargé). Sans effet si déjà confirmé.
    Doit être appelée UNIQUEMENT après vérification du paiement."""
    with transaction.atomic():
        paiement = Paiement.objects.select_for_update().select_related(
            'reservation__client__user', 'reservation__service__prestataire__user',
            'prestataire__user', 'client__user',
        ).get(pk=paiement_id)
        if paiement.statut == 'confirme':
            return paiement

        paiement.statut = 'confirme'
        paiement.save(update_fields=['statut'])
        reservation = paiement.reservation

        if reservation is not None:
            # Paiement d'une prestation : les fonds restent en séquestre jusqu'à
            # ce que le client confirme la fin de l'intervention.
            reservation.statut = 'confirmee'
            reservation.paiement = paiement
            reservation.save(update_fields=['statut', 'paiement'])
            transaction.on_commit(lambda: create_notification(
                reservation.client.user,
                f"Votre paiement pour '{reservation.service.nom}' a été confirmé. Le chat avec le prestataire est ouvert.",
                'paiement'))
            transaction.on_commit(lambda: create_notification(
                reservation.service.prestataire.user,
                f"Le client a payé pour '{reservation.service.nom}'. Les fonds sont sécurisés en séquestre.",
                'paiement'))
        elif paiement.prestataire_id:
            prestataire = Prestataire.objects.select_for_update().get(pk=paiement.prestataire_id)
            if paiement.type_abonnement_vise == 'recharge':
                Prestataire.objects.filter(pk=prestataire.pk).update(solde=F('solde') + paiement.montant_total)
                montant = int(paiement.montant_total)
                transaction.on_commit(lambda: create_notification(
                    prestataire.user, f"Votre solde a été rechargé de {montant:,} FCFA via Mobile Money.", 'paiement'))
            else:
                plan = paiement.type_abonnement_vise
                enregistrer_paiement_abonnement(prestataire, plan, timezone.now() + timezone.timedelta(days=30))
                transaction.on_commit(lambda: create_notification(
                    prestataire.user, f"Votre abonnement {plan.upper()} est activé pour 30 jours.", 'paiement'))
        elif paiement.client_id:
            client = paiement.client
            if paiement.recompense:
                # Points de fidélité décomptés une fois le paiement réduit confirmé
                from ..fidelite import RECOMPENSES_PAR_CODE, depenser
                recompense = RECOMPENSES_PAR_CODE.get(paiement.recompense)
                if recompense and not depenser(client, recompense['cout']):
                    logger.warning('Points insuffisants à la confirmation du paiement %s', paiement.pk)
            client.type_abonnement = 'drive'
            client.date_expiration_abonnement = timezone.now() + timezone.timedelta(days=30)
            client.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])
            transaction.on_commit(lambda: create_notification(
                client.user, "Votre Formule Plus est activée pour 30 jours.", 'paiement'))
        return paiement


def synchroniser_paiement_avec_paygate(paiement):
    """Interroge PayGate pour un paiement en attente et applique le résultat.
    Retourne le statut à jour ('pending' | 'confirme' | 'echoue')."""
    if paiement.statut != 'pending':
        return paiement.statut
    data = verifier_statut_paygate(paiement.transaction_ref)
    if not data:
        return paiement.statut
    try:
        code = int(data.get('status'))
    except (TypeError, ValueError):
        return paiement.statut

    if code == 0:
        montant_recu = data.get('amount')
        if montant_recu is not None:
            try:
                if int(float(montant_recu)) < int(paiement.montant_total):
                    logger.error(f"Montant PayGate insuffisant pour {paiement.transaction_ref}: {montant_recu} < {paiement.montant_total}")
                    Paiement.objects.filter(pk=paiement.pk, statut='pending').update(statut='echoue')
                    return 'echoue'
            except (TypeError, ValueError):
                pass
        return appliquer_confirmation_paiement(paiement.pk).statut
    if code in (4, 6):  # expiré / annulé
        Paiement.objects.filter(pk=paiement.pk, statut='pending').update(statut='echoue')
        return 'echoue'
    return 'pending'  # 2 = en cours


def _creer_paiement_en_attente(**champs):
    identifier = champs['transaction_ref']
    return Paiement.objects.create(statut='pending', tx_reference_paygate='', **champs), identifier


# ── Retraits ────────────────────────────────────────────────────────────────
class DemandeRetraitViewSet(viewsets.ModelViewSet):
    """Lecture + création pour le prestataire ; validation/rejet par un admin.
    PUT/PATCH/DELETE sont désactivés : le montant d'une demande ne peut plus
    être modifié une fois le solde débité."""
    serializer_class = DemandeRetraitSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        if user.is_staff:
            return DemandeRetrait.objects.all()
        return DemandeRetrait.objects.filter(prestataire__user=user)

    def perform_create(self, serializer):
        if paiements_simules():
            # En simulation, le solde peut contenir de l'argent fictif :
            # aucun décaissement réel ne doit être possible.
            raise ValidationError({"error": "Les retraits sont désactivés en mode test (paiements simulés)."})
        prestataire_actuel = Prestataire.objects.filter(user=self.request.user).only('solde').first()
        if not prestataire_actuel:
            raise PermissionDenied("Seuls les prestataires peuvent demander un retrait.")
        if prestataire_actuel.solde < serializer.validated_data['montant']:
            raise ValidationError({"error": "Solde insuffisant pour ce retrait."})
        # Double authentification : code à usage unique reçu par SMS / email
        from ..otp import verifier_code, ErreurCode
        try:
            verifier_code(self.request.user, 'retrait', self.request.data.get('code'))
        except ErreurCode as e:
            raise ValidationError({"error": str(e), "code_requis": True})
        try:
            with transaction.atomic():
                prestataire = Prestataire.objects.select_for_update().get(user=self.request.user)
                montant = serializer.validated_data['montant']
                if prestataire.solde < montant:
                    raise ValidationError({"error": "Solde insuffisant pour ce retrait."})
                Prestataire.objects.filter(pk=prestataire.pk).update(solde=F('solde') - montant)
                serializer.save(prestataire=prestataire)
        except Prestataire.DoesNotExist:
            raise PermissionDenied("Seuls les prestataires peuvent demander un retrait.")

        from django.contrib.auth import get_user_model
        nom = self.request.user.get_full_name() or self.request.user.username
        for admin in get_user_model().objects.filter(is_staff=True):
            create_notification(admin, f"Nouvelle demande de retrait de {montant} FCFA par {nom}.", 'systeme')

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAdminUser])
    def valider(self, request, pk=None):
        with transaction.atomic():
            retrait = DemandeRetrait.objects.select_for_update().get(pk=self.get_object().pk)
            if retrait.statut != 'en_attente':
                return Response({'error': 'Cette demande a déjà été traitée.'}, status=400)
            retrait.statut = 'validee'
            retrait.date_validation = timezone.now()
            retrait.notes_admin = str(request.data.get('notes_admin', ''))[:500]
            retrait.save()
            transaction.on_commit(lambda: create_notification(
                retrait.prestataire.user,
                f"Votre retrait de {retrait.montant} FCFA a été validé et envoyé au {retrait.numero_paiement}.",
                'paiement'))
        return Response(DemandeRetraitSerializer(retrait).data)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAdminUser])
    def rejeter(self, request, pk=None):
        with transaction.atomic():
            retrait = DemandeRetrait.objects.select_for_update().get(pk=self.get_object().pk)
            if retrait.statut != 'en_attente':
                return Response({'error': 'Cette demande a déjà été traitée.'}, status=400)
            retrait.statut = 'rejetee'
            retrait.notes_admin = str(request.data.get('notes_admin', "Refusé par l'admin."))[:500]
            retrait.save()
            # Le montant débité est rendu au prestataire
            Prestataire.objects.filter(pk=retrait.prestataire_id).update(solde=F('solde') + retrait.montant)
            transaction.on_commit(lambda: create_notification(
                retrait.prestataire.user,
                f"Votre retrait de {retrait.montant} FCFA a été rejeté (montant recrédité). Motif : {retrait.notes_admin}",
                'paiement'))
        return Response(DemandeRetraitSerializer(retrait).data)


# ── Paiement d'une réservation ──────────────────────────────────────────────
@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([PaiementRateThrottle])
def initier_paiement(request):
    reservation_id = request.data.get('reservation_id')
    if not reservation_id:
        return Response({"error": "ID de réservation requis"}, status=400)
    telephone, reseau, erreur = _valider_coordonnees_paiement(request)
    if erreur:
        return erreur

    client = Client.objects.filter(user=request.user).first()
    if not client or request.user.type_compte != 'client':
        return Response({"error": "Vous devez être en mode client pour payer."}, status=403)

    identifier = f"SM{uuid.uuid4().hex[:16].upper()}"
    with transaction.atomic():
        try:
            reservation = Reservation.objects.select_for_update().select_related(
                'service__prestataire').get(id=reservation_id, client=client)
        except Reservation.DoesNotExist:
            return Response({"error": "Réservation introuvable"}, status=404)

        if reservation.statut != 'en_attente_paiement' or not reservation.prix_fixe:
            return Response({"error": "Cette réservation n'est pas en attente de paiement."}, status=400)
        if Paiement.objects.filter(reservation=reservation, statut__in=['pending', 'confirme']).exists():
            return Response({"error": "Un paiement est déjà en cours ou effectué pour cette réservation."}, status=400)

        # Montant calculé par le serveur à partir du prix fixé par le prestataire
        total = valider_montant_fcfa(reservation.montant)
        if total is None:
            return Response({"error": "Montant de la réservation invalide."}, status=400)
        prestataire = expirer_abonnement_si_necessaire(reservation.service.prestataire)
        frais = round(total * _taux_commission(prestataire))

        paiement, _ = _creer_paiement_en_attente(
            reservation=reservation, methode=reseau.lower(), montant_total=total,
            montant_prestataire=total - frais, montant_frais=frais,
            telephone=telephone, numero_client=telephone, transaction_ref=identifier,
        )

    if paiements_simules():
        appliquer_confirmation_paiement(paiement.pk)
        return Response({"identifier": identifier, "reservation_id": reservation.id, "simulation": True,
                         "message": "Paiement simulé — réservation confirmée."})

    data, message = demander_paiement_paygate(telephone, total, reseau, identifier,
                                             f"Service Market - reservation {reservation.id}")
    if not data:
        Paiement.objects.filter(pk=paiement.pk).update(statut='echoue')
        return Response({"error": message}, status=400)
    Paiement.objects.filter(pk=paiement.pk).update(tx_reference_paygate=str(data.get('tx_reference', '')))
    return Response({"identifier": identifier, "reservation_id": reservation.id, "statut": "pending",
                     "message": "Validez le paiement sur votre téléphone."})


# ── Abonnement prestataire par Mobile Money ─────────────────────────────────
@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([PaiementRateThrottle])
def initier_paiement_abonnement(request):
    plan = request.data.get('plan')
    if plan not in COUT_ABONNEMENT:
        return Response({"error": "Plan invalide. Choisissez 'pro' ou 'prestige'."}, status=400)
    telephone, reseau, erreur = _valider_coordonnees_paiement(request)
    if erreur:
        return erreur

    prestataire = Prestataire.objects.filter(user=request.user).first()
    if not prestataire:
        return Response({"error": "Vous devez être prestataire pour souscrire à un abonnement."}, status=403)
    prestataire = expirer_abonnement_si_necessaire(prestataire)

    # Abonnement déjà payé et valide : réactivation sans nouveau paiement
    souscription = get_souscription_valide(prestataire, plan)
    if souscription:
        prestataire.type_abonnement = plan
        prestataire.date_expiration_abonnement = souscription.date_expiration
        prestataire.save(update_fields=['type_abonnement', 'date_expiration_abonnement'])
        return Response({"already_paid": True, "message": f"Abonnement {plan.upper()} déjà payé : réactivé sans frais.",
                         "type_abonnement": plan, "date_expiration_abonnement": souscription.date_expiration})

    if Paiement.objects.filter(prestataire=prestataire, type_abonnement_vise=plan, statut='pending').exists():
        return Response({"error": "Un paiement pour cet abonnement est déjà en cours."}, status=400)

    cout = COUT_ABONNEMENT[plan]
    identifier = f"SUB{uuid.uuid4().hex[:16].upper()}"
    paiement, _ = _creer_paiement_en_attente(
        prestataire=prestataire, type_abonnement_vise=plan, montant_total=cout, montant_prestataire=0,
        montant_frais=cout, telephone=telephone, methode=reseau.lower(), transaction_ref=identifier,
    )

    if paiements_simules():
        appliquer_confirmation_paiement(paiement.pk)
        prestataire.refresh_from_db()
        return Response({"identifier": identifier, "simulation": True, "message": "Paiement simulé — abonnement activé.",
                         "type_abonnement": prestataire.type_abonnement,
                         "date_expiration_abonnement": prestataire.date_expiration_abonnement})

    data, message = demander_paiement_paygate(telephone, cout, reseau, identifier, f"Abonnement {plan.upper()}")
    if not data:
        Paiement.objects.filter(pk=paiement.pk).update(statut='echoue')
        return Response({"error": message}, status=400)
    Paiement.objects.filter(pk=paiement.pk).update(tx_reference_paygate=str(data.get('tx_reference', '')))
    return Response({"identifier": identifier, "statut": "pending", "message": "Validez le paiement sur votre téléphone."})


# ── Recharge du solde prestataire ───────────────────────────────────────────
@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([PaiementRateThrottle])
def initier_recharge_solde(request):
    montant = valider_montant_fcfa(request.data.get('montant'))
    if montant is None:
        return Response({"error": "Montant invalide (entier entre 100 et 2 000 000 FCFA)."}, status=400)
    telephone, reseau, erreur = _valider_coordonnees_paiement(request)
    if erreur:
        return erreur

    prestataire = Prestataire.objects.filter(user=request.user).first()
    if not prestataire:
        return Response({"error": "Vous devez être prestataire pour recharger votre solde."}, status=403)

    identifier = f"RCG{uuid.uuid4().hex[:16].upper()}"
    paiement, _ = _creer_paiement_en_attente(
        prestataire=prestataire, type_abonnement_vise='recharge', montant_total=montant,
        montant_prestataire=montant, montant_frais=0, telephone=telephone,
        methode=reseau.lower(), transaction_ref=identifier,
    )

    if paiements_simules():
        appliquer_confirmation_paiement(paiement.pk)
        prestataire.refresh_from_db()
        return Response({"identifier": identifier, "simulation": True, "message": "Recharge simulée.",
                         "solde": float(prestataire.solde)})

    data, message = demander_paiement_paygate(telephone, montant, reseau, identifier, "Recharge solde prestataire")
    if not data:
        Paiement.objects.filter(pk=paiement.pk).update(statut='echoue')
        return Response({"error": message}, status=400)
    Paiement.objects.filter(pk=paiement.pk).update(tx_reference_paygate=str(data.get('tx_reference', '')))
    return Response({"identifier": identifier, "statut": "pending", "message": "Validez le paiement sur votre téléphone."})


# ── Callback PayGate ────────────────────────────────────────────────────────
@csrf_exempt
def paygate_callback(request):
    """Notification de PayGate. Le contenu n'est PAS cru sur parole : on ne
    retient que l'identifiant, puis on interroge l'API de statut PayGate."""
    if request.method != 'POST':
        return JsonResponse({"error": "Method not allowed"}, status=405)

    attendu = settings.PAYGATE_CALLBACK_SECRET
    if not attendu and not settings.DEBUG:
        logger.critical("paygate_callback: PAYGATE_CALLBACK_SECRET absent — callback refusé (fail closed).")
        return JsonResponse({"error": "Non configuré"}, status=503)
    if attendu and not secret_egal(request.GET.get('secret') or request.headers.get('X-Paygate-Secret'), attendu):
        logger.warning("paygate_callback: secret invalide.")
        return JsonResponse({"error": "Non autorisé"}, status=403)

    import json
    try:
        data = json.loads(request.body or b'{}')
    except (ValueError, UnicodeDecodeError):
        data = request.POST
    identifier = str(data.get('identifier') or '')[:40]
    if not identifier:
        return JsonResponse({"error": "Identifier manquant"}, status=400)

    paiement = Paiement.objects.filter(transaction_ref=identifier).first()
    if not paiement:
        return JsonResponse({"error": "Paiement inconnu"}, status=404)

    statut = synchroniser_paiement_avec_paygate(paiement)
    return JsonResponse({"ok": True, "statut": statut})


# ── Suivi du paiement par l'app ─────────────────────────────────────────────
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def verifier_paiement(request):
    """Statut d'un paiement du demandeur. Si le callback n'est pas encore
    arrivé, on interroge PayGate directement (filet de sécurité)."""
    identifier = request.query_params.get('identifier')
    if not identifier:
        return Response({"error": "Paramètre 'identifier' manquant"}, status=400)
    user = request.user
    qs = Paiement.objects.filter(transaction_ref=identifier)
    if not user.is_staff:
        qs = qs.filter(Q(reservation__client__user=user) | Q(prestataire__user=user) | Q(client__user=user))
    paiement = qs.first()
    if not paiement:
        return Response({"error": "Paiement introuvable"}, status=404)
    return Response({"statut": synchroniser_paiement_avec_paygate(paiement)})


class PaiementViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PaiementSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff or user.is_superuser:
            return Paiement.objects.all().order_by('-date_paiement')
        if user.type_compte == 'prestataire':
            return Paiement.objects.filter(
                Q(prestataire__user=user) | Q(reservation__service__prestataire__user=user)
            ).distinct().order_by('-date_paiement')
        return Paiement.objects.filter(
            Q(client__user=user) | Q(reservation__client__user=user)
        ).distinct().order_by('-date_paiement')

    @action(detail=False, methods=['get'], url_path='releve-pdf')
    def releve_pdf(self, request):
        """Relevé PDF des transactions de l'utilisateur connecté (?annee=AAAA optionnel)."""
        from django.http import HttpResponse
        from ..releve_pdf import generer_releve_pdf
        annee = request.query_params.get('annee')
        if annee and not (str(annee).isdigit() and 2020 <= int(annee) <= timezone.now().year):
            return Response({'error': 'Année invalide.'}, status=400)
        try:
            pdf = generer_releve_pdf(request.user, int(annee) if annee else None)
        except ImportError:
            return Response({'error': "Génération PDF indisponible sur le serveur."}, status=503)
        response = HttpResponse(pdf, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="releve-servicemarket-{annee or "complet"}.pdf"'
        response['Cache-Control'] = 'no-store'
        return response
