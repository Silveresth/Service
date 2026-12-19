"""Devis en photos : le client envoie jusqu'à 3 photos (et une note vocale) ;
les artisans de la catégorie situés à proximité proposent un prix ;
le client retient une offre, ce qui crée une réservation à prix fixé."""
import logging
from ..utils import reference

from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from commerce.tarifs import coordonnees_valides, distance_km

from .. import offres
from ..models import Atelier, Categorie, Client, DemandeDevis, OffreDevis, Prestataire, Reservation, Service
from ..taches import lancer
from ..utils import fichier_media_valide
from ..moderation import MESSAGE_BLOCAGE, comptes_bloques, est_bloque
from ..utils_notifications import create_notification

logger = logging.getLogger(__name__)
RAYON_DEVIS_KM = 30
MAX_DEMANDES_OUVERTES = 3


def url_fichier(champ, request):
    if not champ:
        return None
    url = champ.url
    return url if url.startswith('http') or not request else request.build_absolute_uri(url)


def artisans_proches(categorie, lat, lng):
    """Prestataires ayant un service dans la catégorie et un atelier à moins de RAYON_DEVIS_KM."""
    ids = Service.objects.filter(categorie=categorie).values_list('prestataire_id', flat=True).distinct()
    proches = set()
    for atelier in Atelier.objects.filter(prestataire_id__in=ids, est_actif=True).only('prestataire_id', 'latitude', 'longitude'):
        if distance_km(lat, lng, atelier.latitude, atelier.longitude) <= RAYON_DEVIS_KM:
            proches.add(atelier.prestataire_id)
    return Prestataire.objects.filter(id__in=proches).select_related('user')


def serialiser_offre(offre, montrer_contact=False):
    p = offre.prestataire
    data = {
        'id': offre.id, 'montant': offre.montant, 'delai': offre.delai, 'message': offre.message,
        'statut': offre.statut, 'date_creation': offre.date_creation,
        'prestataire': {'id': p.id, 'nom': p.user.get_full_name() or p.user.username, 'specialite': p.specialite},
    }
    if montrer_contact:
        data['prestataire']['telephone'] = p.user.telephone
    return data


def serialiser_demande(demande, request, vue_artisan=None):
    photos = [url_fichier(getattr(demande, f'photo_{i}'), request) for i in (1, 2, 3)]
    data = {
        'id': demande.id, 'reference': reference('DEV', demande.pk), 'categorie': demande.categorie_id, 'categorie_nom': demande.categorie.nom,
        'description': demande.description, 'photos': [p for p in photos if p],
        'audio_url': url_fichier(demande.audio, request), 'lieu': demande.lieu,
        'statut': demande.statut, 'expire_le': demande.expire_le, 'date_creation': demande.date_creation,
        'reservation': demande.reservation_id, 'gros_travaux': demande.gros_travaux,
    }
    if vue_artisan:
        # L'artisan ne voit ni le nom ni la position exacte du client avant d'être choisi
        data['distance_km'] = round(distance_km(demande.latitude, demande.longitude, *vue_artisan['pos']), 1) \
            if vue_artisan.get('pos') else None
        mienne = next((o for o in demande.offres.all() if o.prestataire_id == vue_artisan['prestataire'].id), None)
        data['mon_offre'] = serialiser_offre(mienne) if mienne else None
        data['nb_offres'] = len(demande.offres.all())
    else:
        data['offres'] = [serialiser_offre(o, montrer_contact=o.statut == 'acceptee') for o in demande.offres.all()]
    return data


def expirer_demandes():
    DemandeDevis.objects.filter(statut='ouverte', expire_le__lt=timezone.now()).update(statut='expiree')


class DevisViewSet(viewsets.GenericViewSet):
    permission_classes = [permissions.IsAuthenticated]
    queryset = DemandeDevis.objects.none()

    def _client(self):
        client, _ = Client.objects.get_or_create(user=self.request.user)
        return client

    def _prestataire(self):
        return Prestataire.objects.filter(user=self.request.user).first()

    # ── Côté client ──────────────────────────────────────────────────────────
    def list(self, request):
        """Mes demandes de devis (client) avec les offres reçues."""
        expirer_demandes()
        demandes = (DemandeDevis.objects.filter(client__user=request.user)
                    .select_related('categorie').prefetch_related('offres__prestataire__user')[:50])
        return Response([serialiser_demande(d, request) for d in demandes])

    def retrieve(self, request, pk=None):
        demande = (DemandeDevis.objects.select_related('categorie')
                   .prefetch_related('offres__prestataire__user').filter(pk=pk).first())
        if not demande:
            return Response({'error': 'Demande introuvable.'}, status=404)
        if demande.client.user_id == request.user.id:
            return Response(serialiser_demande(demande, request))
        prest = self._prestataire()
        if prest and demande.statut == 'ouverte':
            return Response(serialiser_demande(demande, request, vue_artisan={'prestataire': prest, 'pos': self._position(prest)}))
        return Response({'error': 'Demande introuvable.'}, status=404)

    def create(self, request):
        if getattr(request.user, 'type_compte', '') != 'client':
            return Response({'error': 'Passez en mode client pour demander un devis.'}, status=403)
        d = request.data
        categorie = Categorie.objects.filter(pk=str(d.get('categorie', '')).strip() or 0).first()
        if not categorie:
            return Response({'error': 'Choisissez le type de travaux.'}, status=400)
        if not coordonnees_valides(d.get('latitude'), d.get('longitude')):
            return Response({'error': 'Position requise pour trouver les artisans proches.'}, status=400)
        photos = [request.FILES.get(f'photo_{i}') for i in (1, 2, 3)]
        photos = [p for p in photos if p] or request.FILES.getlist('photos')[:3]
        if not photos:
            return Response({'error': 'Ajoutez au moins une photo du problème.'}, status=400)
        if not all(fichier_media_valide(p, ['image']) for p in photos):
            return Response({'error': 'Photo invalide (image de 10 Mo maximum).'}, status=400)
        audio = request.FILES.get('note_vocale') or request.FILES.get('audio')
        if not fichier_media_valide(audio, ['audio', 'video']):
            return Response({'error': 'Note vocale invalide (15 Mo maximum).'}, status=400)
        client = self._client()
        expirer_demandes()
        if DemandeDevis.objects.filter(client=client, statut='ouverte').count() >= MAX_DEMANDES_OUVERTES:
            return Response({'error': f'Vous avez déjà {MAX_DEMANDES_OUVERTES} demandes de devis en cours.'}, status=429)

        demande = DemandeDevis(
            client=client, categorie=categorie, description=str(d.get('description') or '')[:1000],
            lieu=str(d.get('lieu') or '')[:300], gros_travaux=d.get('gros_travaux') in (True, 'true', '1', 1),
            latitude=round(float(d['latitude']), 6), longitude=round(float(d['longitude']), 6), audio=audio)
        for i, p in enumerate(photos, 1):
            setattr(demande, f'photo_{i}', p)
        demande.save()

        demande_id, lat, lng = demande.id, demande.latitude, demande.longitude

        def prevenir():
            bloques = comptes_bloques(request.user.id)
            for prest in artisans_proches(categorie, lat, lng):
                if prest.user_id in bloques:
                    continue
                if demande.gros_travaux and not offres.regles(prest.user)['gros_travaux']:
                    continue
                if prest.user_id != request.user.id:
                    create_notification(prest.user, f"Nouvelle demande de devis en {categorie.nom} près de chez vous ({reference('DEV', demande_id)}). Proposez votre prix.", 'reservation')
        lancer(prevenir)
        return Response(serialiser_demande(demande, request), status=201)

    @action(detail=True, methods=['post'])
    def annuler(self, request, pk=None):
        demande = DemandeDevis.objects.filter(pk=pk, client__user=request.user, statut='ouverte').first()
        if not demande:
            return Response({'error': 'Demande introuvable ou déjà traitée.'}, status=404)
        demande.statut = 'fermee'
        demande.save(update_fields=['statut'])
        return Response({'statut': 'fermee'})

    @action(detail=True, methods=['post'], url_path=r'offres/(?P<offre_id>\d+)/accepter')
    def accepter_offre(self, request, pk=None, offre_id=None):
        """Le client retient une offre : une réservation au prix proposé est créée, les autres offres sont écartées."""
        with transaction.atomic():
            demande = DemandeDevis.objects.select_for_update().filter(pk=pk, client__user=request.user).first()
            if not demande:
                return Response({'error': 'Demande introuvable.'}, status=404)
            if demande.statut != 'ouverte' or demande.expire_le < timezone.now():
                return Response({'error': 'Cette demande n’est plus ouverte.'}, status=400)
            offre = demande.offres.select_related('prestataire__user').filter(pk=offre_id, statut='proposee').first()
            if not offre:
                return Response({'error': 'Offre introuvable.'}, status=404)
            if est_bloque(offre.prestataire.user_id, request.user.id):
                return Response({'error': MESSAGE_BLOCAGE}, status=403)
            service = (Service.objects.filter(prestataire=offre.prestataire, categorie=demande.categorie).first()
                       or Service.objects.filter(prestataire=offre.prestataire).first())
            if not service:
                return Response({'error': 'Cet artisan n’a plus de service actif.'}, status=400)
            texte = demande.description or 'Voir les photos du devis.'
            reservation = Reservation.objects.create(
                client=demande.client, service=service, montant=offre.montant, prix_fixe=True, confirmation=True,
                statut='en_attente_paiement', type_demande='planifiee', lieu=demande.lieu,
                latitude=demande.latitude, longitude=demande.longitude,
                notes=f'Devis {reference("DEV", demande.pk)} : {texte}'[:2000],
                photo_1=demande.photo_1, photo_2=demande.photo_2, photo_3=demande.photo_3, audio=demande.audio)
            offre.statut = 'acceptee'
            offre.save(update_fields=['statut'])
            perdantes = list(demande.offres.exclude(pk=offre.pk).select_related('prestataire__user'))
            demande.offres.exclude(pk=offre.pk).update(statut='refusee')
            demande.statut = 'attribuee'
            demande.reservation = reservation
            demande.save(update_fields=['statut', 'reservation'])

        create_notification(offre.prestataire.user, f"Votre devis de {offre.montant} FCFA a été retenu (demande {reference('DEV', demande.pk)}). Discutez avec le client dans la réservation {reference('RES', reservation.pk)}.", 'reservation')
        for o in perdantes:
            create_notification(o.prestataire.user, f"Le client a retenu une autre offre pour la demande de devis {reference('DEV', demande.pk)}.", 'reservation')
        return Response({'reservation_id': reservation.id, 'montant': offre.montant})

    # ── Côté artisan ─────────────────────────────────────────────────────────
    def _position(self, prest):
        lat, lng = self.request.query_params.get('lat'), self.request.query_params.get('lng')
        if coordonnees_valides(lat, lng):
            return float(lat), float(lng)
        atelier = prest.ateliers.filter(est_actif=True).first()
        return (float(atelier.latitude), float(atelier.longitude)) if atelier else None

    @action(detail=False, methods=['get'])
    def ouvertes(self, request):
        """Demandes ouvertes dans les catégories de l'artisan, à moins de RAYON_DEVIS_KM."""
        prest = self._prestataire()
        if not prest:
            return Response({'error': 'Réservé aux artisans.'}, status=403)
        expirer_demandes()
        pos = self._position(prest)
        categories = Service.objects.filter(prestataire=prest).values_list('categorie_id', flat=True)
        demandes = DemandeDevis.objects.filter(statut='ouverte', categorie_id__in=categories)
        if not offres.regles(request.user)['gros_travaux']:
            demandes = demandes.filter(gros_travaux=False)
        demandes = (demandes.exclude(client__user=request.user)
                    .exclude(client__user__in=comptes_bloques(request.user.id))
                    .select_related('categorie').prefetch_related('offres')[:200])
        resultat = []
        for d in demandes:
            if pos and distance_km(d.latitude, d.longitude, *pos) > RAYON_DEVIS_KM:
                continue
            resultat.append(serialiser_demande(d, request, vue_artisan={'prestataire': prest, 'pos': pos}))
        resultat.sort(key=lambda x: x['distance_km'] if x['distance_km'] is not None else 1e9)
        return Response(resultat)

    @action(detail=True, methods=['post'])
    def proposer(self, request, pk=None):
        prest = self._prestataire()
        if not prest:
            return Response({'error': 'Réservé aux artisans.'}, status=403)
        demande = DemandeDevis.objects.select_related('client__user', 'categorie').filter(pk=pk, statut='ouverte').first()
        if not demande or demande.expire_le < timezone.now():
            return Response({'error': 'Cette demande n’est plus ouverte.'}, status=404)
        if demande.client.user_id == request.user.id:
            return Response({'error': 'Vous ne pouvez pas répondre à votre propre demande.'}, status=400)
        if est_bloque(demande.client.user_id, request.user.id):
            return Response({'error': MESSAGE_BLOCAGE}, status=403)
        if not Service.objects.filter(prestataire=prest, categorie=demande.categorie).exists():
            return Response({'error': 'Publiez d’abord un service dans cette catégorie.'}, status=403)
        regles = offres.regles(request.user)
        if demande.gros_travaux and not regles['gros_travaux']:
            return Response({'error': 'Les gros travaux sont réservés aux formules Pro et Entreprise.'}, status=403)
        # Offres du mois selon la formule (une offre modifiée ne compte pas deux fois)
        deja = OffreDevis.objects.filter(demande=demande, prestataire=prest).exists()
        if not deja and regles['max_offres_devis'] is not None:
            debut_mois = timezone.now().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            if OffreDevis.objects.filter(prestataire=prest, date_creation__gte=debut_mois).count() >= regles['max_offres_devis']:
                return Response({'error': f"Votre formule {regles['nom']} permet {regles['max_offres_devis']} offres de devis "
                                          f"par mois. Passez à une formule supérieure pour en envoyer plus."}, status=403)
        try:
            montant = int(request.data.get('montant'))
        except (TypeError, ValueError):
            montant = 0
        if not 500 <= montant <= 50_000_000:
            return Response({'error': 'Prix invalide (500 FCFA minimum).'}, status=400)
        offre, creee = OffreDevis.objects.update_or_create(
            demande=demande, prestataire=prest,
            defaults={'montant': montant, 'delai': str(request.data.get('delai') or '')[:80],
                      'message': str(request.data.get('message') or '')[:1000]})
        if creee:
            create_notification(demande.client.user, f"Nouveau devis reçu : {montant} FCFA pour votre demande en {demande.categorie.nom}.", 'reservation')
        return Response(serialiser_offre(offre), status=201 if creee else 200)

    @action(detail=False, methods=['get'], url_path='mes-offres')
    def mes_offres(self, request):
        prest = self._prestataire()
        if not prest:
            return Response([])
        offres = (OffreDevis.objects.filter(prestataire=prest)
                  .select_related('demande__categorie', 'prestataire__user').order_by('-date_creation')[:50])
        return Response([{**serialiser_offre(o), 'demande': {
            'id': o.demande_id, 'categorie_nom': o.demande.categorie.nom, 'statut': o.demande.statut,
            'reservation': o.demande.reservation_id if o.statut == 'acceptee' else None}} for o in offres])
