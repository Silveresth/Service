"""Formules (Essentiel / Pro / Entreprise), portefeuille du compte, dossier entreprise et
récompenses de fidélité. Les prix et règles viennent uniquement de service/offres.py."""
import uuid

from django.db import transaction
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .. import offres
from ..models import Client, Compte, Paiement, Prestataire
from ..utils_notifications import create_notification
from .helpers import PaiementRateThrottle


@api_view(['GET'])
@permission_classes([AllowAny])
def offres_publiques(request):
    """Formules, commissions et seuils affichés dans l'application (mêmes valeurs que le serveur)."""
    return Response(offres.offre_publique())


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def ma_formule(request):
    """Formule active, portefeuille et dossier entreprise du compte connecté."""
    return Response(offres.etat_compte(request.user))


def payer_formule_avec_solde(compte, formule, duree):
    """Prend la formule sur le portefeuille. Retourne un message d'erreur, ou None si c'est fait."""
    cout = offres.prix_formule(formule, duree)
    if cout is None:
        return 'Formule ou durée invalide.'
    refus = offres.peut_souscrire(compte, formule)
    if refus:
        return refus
    with transaction.atomic():
        compte = Compte.objects.select_for_update().get(pk=compte.pk)
        if compte.solde < cout:
            return (f'Portefeuille insuffisant : la formule coûte {cout:,} FCFA et vous avez '
                    f'{int(compte.solde):,} FCFA. Rechargez-le ou payez par Mobile Money.').replace(',', ' ')
        offres.crediter(compte, -cout)
        offres.crediter_plateforme(cout)
        fin = offres.activer_formule(compte, formule, duree)
        Paiement.objects.create(
            compte=compte, prestataire=Prestataire.objects.filter(user=compte).first(),
            type_abonnement_vise=formule, duree=duree, montant_total=cout, montant_prestataire=0,
            montant_frais=cout, statut='confirme', methode='flooz', telephone=compte.telephone or '',
            transaction_ref=f"SUB-{uuid.uuid4().hex[:12].upper()}",
        )
    create_notification(compte, f"Votre formule {offres.FORMULES[formule]['nom']} est active jusqu’au "
                                f"{fin.strftime('%d/%m/%Y')} (payée avec votre portefeuille).", 'paiement')
    return None


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([PaiementRateThrottle])
def souscrire_formule(request):
    """Formule payée avec le portefeuille. Corps : formule, duree ('mois' | 'semaine').
    Le paiement par Mobile Money passe par /paiement/abonnement/initier/."""
    erreur = payer_formule_avec_solde(request.user, request.data.get('formule'), request.data.get('duree') or 'mois')
    if erreur:
        return Response({'error': erreur}, status=400)
    request.user.refresh_from_db()
    return Response(offres.etat_compte(request.user))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def dossier_entreprise(request):
    """Une société s'identifie (raison sociale, RCCM, NIF, photo du RCCM) ; un administrateur vérifie."""
    from ..utils import fichier_media_valide
    compte = request.user
    if compte.entreprise_statut == 'verifiee':
        return Response({'error': 'Votre entreprise est déjà vérifiée.'}, status=400)
    raison = str(request.data.get('raison_sociale') or '').strip()[:150]
    rccm = str(request.data.get('rccm') or '').strip()[:40]
    nif = str(request.data.get('nif') or '').strip()[:30]
    document = request.FILES.get('document_rccm')
    if len(raison) < 2 or len(rccm) < 4 or len(nif) < 4:
        return Response({'error': 'Indiquez la raison sociale, le numéro RCCM et le NIF.'}, status=400)
    if not document and not compte.document_rccm:
        return Response({'error': 'Ajoutez une photo de votre RCCM.'}, status=400)
    if document and not fichier_media_valide(document, ['image']):
        return Response({'error': 'Photo invalide (image de 10 Mo maximum).'}, status=400)
    compte.raison_sociale, compte.rccm, compte.nif = raison, rccm, nif
    compte.entreprise_statut, compte.motif_rejet_entreprise = 'en_cours', ''
    champs = ['raison_sociale', 'rccm', 'nif', 'entreprise_statut', 'motif_rejet_entreprise']
    if document:
        compte.document_rccm = document
        champs.append('document_rccm')
    compte.save(update_fields=champs)
    for admin in Compte.objects.filter(is_staff=True):
        create_notification(admin, f"Nouveau dossier entreprise à vérifier : {raison} (RCCM {rccm}).", 'systeme')
    return Response(offres.etat_compte(compte))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def echanger_recompense(request):
    """Échange de points de fidélité contre des bons de livraison (clients)."""
    from ..fidelite import echanger, resume
    client = Client.objects.filter(user=request.user).first()
    if not client or request.user.type_compte != 'client':
        return Response({'error': 'Le programme de fidélité est réservé aux clients.'}, status=403)
    if not echanger(client, str(request.data.get('recompense') or '')):
        return Response({'error': 'Pas assez de points pour cette récompense.'}, status=400)
    return Response({'disponible': True, **resume(client)})
