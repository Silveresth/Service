"""Service par SMS pour les zones mal couvertes (webhook Twilio).

Commandes (insensibles à la casse et aux accents) :
  ARTISAN <métier> [quartier]  → les 3 artisans les mieux placés, numérotés
  RESERVER <n>                 → demande de réservation auprès de l'artisan n de la dernière recherche
  AIDE                         → rappel des commandes
Le numéro de l'artisan n'est jamais envoyé : la mise en relation passe par une
réservation (l'artisan rappelle le client), comme dans l'application.
Seuls les numéros d'un compte client inscrit peuvent réserver."""
import base64
import hashlib
import hmac
import logging
from ..utils import reference
import re
import unicodedata
from xml.sax.saxutils import escape

from django.conf import settings
from django.core.cache import cache
from django.db.models import Avg, F, Q
from django.http import HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from ..models import Client, Compte, Reservation, Service
from ..utils_notifications import create_notification

logger = logging.getLogger(__name__)
LIMITE_PAR_HEURE = 20

AIDE = ("ServiceMarket par SMS :\n"
        "ARTISAN plombier Be -> 3 artisans proches\n"
        "RESERVER 1 -> reserver le n°1\n"
        "Inscrivez-vous une fois dans l'application pour reserver.")


def signature_twilio(url, params, jeton):
    """Signature Twilio : HMAC-SHA1(url + clés triées concaténées à leurs valeurs), en base64."""
    donnees = url + ''.join(f'{k}{params[k]}' for k in sorted(params))
    return base64.b64encode(hmac.new(jeton.encode(), donnees.encode('utf-8'), hashlib.sha1).digest()).decode()


def sans_accents(texte):
    return ''.join(c for c in unicodedata.normalize('NFD', texte) if unicodedata.category(c) != 'Mn').lower()


def huit_chiffres(numero):
    """Les 8 derniers chiffres (numéro togolais sans l'indicatif +228)."""
    return re.sub(r'\D', '', numero or '')[-8:]


def reponse(texte):
    return HttpResponse(f'<?xml version="1.0" encoding="UTF-8"?><Response><Message>{escape(texte[:600])}</Message></Response>',
                        content_type='application/xml')


def compte_du_numero(numero):
    fin = huit_chiffres(numero)
    if len(fin) < 8:
        return None
    return Compte.objects.filter(telephone__endswith=fin, is_active=True).first()


def rechercher(metier, quartier):
    """Services disponibles dont le nom ou la catégorie correspond au métier, filtrés par quartier si possible."""
    racine = metier[:6]  # « plombier » ↔ « plomberie », « electricien » ↔ « electricite »
    qs = (Service.objects.filter(disponibilite=True, prestataire__user__is_active=True)
          .filter(Q(nom__icontains=racine) | Q(categorie__nom__icontains=racine) | Q(prestataire__specialite__icontains=racine))
          .select_related('prestataire__user', 'categorie')
          .annotate(note=Avg('reservations__evaluation__note')))
    if quartier:
        proches = qs.filter(prestataire__ateliers__adresse__icontains=quartier).distinct()
        if proches.exists():
            qs = proches
    vus, resultats = set(), []
    for s in qs.order_by(F('note').desc(nulls_last=True))[:30]:
        if s.prestataire_id not in vus:
            vus.add(s.prestataire_id)
            resultats.append(s)
        if len(resultats) == 3:
            break
    return resultats


@csrf_exempt
@require_POST
def sms_entrant(request):
    jeton = getattr(settings, 'TWILIO_AUTH_TOKEN', '')
    if not jeton:
        return HttpResponse(status=503)
    url = getattr(settings, 'SMS_WEBHOOK_URL', '') or request.build_absolute_uri()
    attendue = signature_twilio(url, request.POST.dict(), jeton)
    if not hmac.compare_digest(attendue, request.headers.get('X-Twilio-Signature', '')):
        logger.warning('SMS entrant : signature Twilio invalide.')
        return HttpResponse(status=403)

    numero = request.POST.get('From', '')
    cle_debit = f'sms_entrant:{huit_chiffres(numero)}'
    nb = cache.get(cle_debit, 0)
    if nb >= LIMITE_PAR_HEURE:
        return HttpResponse('<Response/>', content_type='application/xml')  # silence : pas de coût d'envoi
    cache.set(cle_debit, nb + 1, 3600)

    mots = sans_accents(request.POST.get('Body', '')).split()
    commande = mots[0] if mots else ''

    if commande in ('artisan', 'artisans', 'cherche'):
        if len(mots) < 2:
            return reponse('Precisez le metier. Exemple : ARTISAN plombier Be')
        metier, quartier = mots[1], ' '.join(mots[2:])
        services = rechercher(metier, quartier)
        if not services:
            return reponse(f"Aucun artisan trouve pour « {metier} ». Essayez un autre mot (ex. macon, electricien).")
        cache.set(f'sms_recherche:{huit_chiffres(numero)}', [s.id for s in services], 3600)
        lignes = [f"{i}. {s.prestataire.user.get_full_name() or s.prestataire.user.username} - {s.nom}"
                  + (f" ({s.note:.1f}/5)" if s.note else '') for i, s in enumerate(services, 1)]
        return reponse('\n'.join(lignes) + '\nRepondez RESERVER 1, 2 ou 3.')

    if commande in ('reserver', 'reserve'):
        ids = cache.get(f'sms_recherche:{huit_chiffres(numero)}') or []
        choix = int(mots[1]) if len(mots) > 1 and mots[1].isdigit() else 0
        if not 1 <= choix <= len(ids):
            return reponse('Faites d’abord une recherche : ARTISAN plombier Be')
        compte = compte_du_numero(numero)
        if not compte or compte.type_compte != 'client':
            return reponse("Ce numero n'est lie a aucun compte client. Inscrivez-vous une fois dans l'application ServiceMarket.")
        service = Service.objects.select_related('prestataire__user').filter(pk=ids[choix - 1]).first()
        if not service:
            return reponse('Cet artisan n’est plus disponible. Refaites une recherche.')
        client, _ = Client.objects.get_or_create(user=compte)
        reservation = Reservation.objects.create(
            client=client, service=service, montant=0, statut='en_attente', type_demande='urgente',
            lieu=compte.adresse or '', notes='Demande envoyée par SMS. Appelez le client pour préciser le besoin.',
            moyen_paiement='Cash')
        create_notification(service.prestataire.user, f"Nouvelle demande par SMS (réservation {reference('RES', reservation.pk)}) : {service.nom}.", 'reservation')
        cache.delete(f'sms_recherche:{huit_chiffres(numero)}')
        return reponse(f"Demande {reference('RES', reservation.pk)} envoyee a {service.prestataire.user.get_full_name() or service.prestataire.user.username}. "
                       "L'artisan vous contacte pour fixer le prix.")

    return reponse(AIDE)
