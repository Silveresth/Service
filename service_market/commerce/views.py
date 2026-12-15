import logging

from django.db import transaction
from django.db.models import Count, F, Q
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from service import offres
from service.fidelite import rendre_credit_livraison, utiliser_credit_livraison
from service.utils import fichier_media_valide, reference
from service.utils_notifications import create_notification

from .models import Boutique, Commande, Course, LigneCommande, Livreur, Produit
from .serializers import BoutiqueSerializer, CommandeSerializer, CourseSerializer, LivreurSerializer, ProduitSerializer
from .tarifs import bareme, coordonnees_valides, detail_prix, distance_km, distance_max_km, prix_course

logger = logging.getLogger(__name__)
RAYON_LIVREUR_KM = 15


def position(request):
    """(lat, lng) transmis en paramètres, ou None."""
    lat, lng = request.query_params.get('lat'), request.query_params.get('lng')
    return (float(lat), float(lng)) if coordonnees_valides(lat, lng) else None


def trier_par_distance(objets, pos, lat_de, lng_de):
    """Ajoute .distance (km) et trie ; les objets sans coordonnées passent à la fin."""
    for o in objets:
        la, lo = lat_de(o), lng_de(o)
        o.distance = distance_km(pos[0], pos[1], la, lo) if la is not None and lo is not None else None
    return sorted(objets, key=lambda o: o.distance if o.distance is not None else 1e9)


def cloturer_commande(commande):
    """Commande remise au client : commission de la plateforme sur les produits, prélevée sur le
    portefeuille de la boutique (le client paie la boutique en main propre). Une seule fois."""
    if commande.commission:
        return
    proprietaire = commande.boutique.proprietaire
    commande.commission = round(commande.total_produits * offres.taux_boutique(proprietaire))
    Commande.objects.filter(pk=commande.pk).update(commission=commande.commission)
    offres.prelever_commission(proprietaire, commande.commission)


def cloturer_course(course):
    """Course livrée : part de la plateforme prélevée sur le portefeuille du livreur ; le bon de
    livraison du client (payé par la plateforme) lui est rendu sur ce même portefeuille."""
    if course.commission or not course.livreur_id:
        return
    course.commission = round(course.prix * offres.COMMISSION_COURSE / 100)
    Course.objects.filter(pk=course.pk).update(commission=course.commission)
    net = course.commission - course.remise_fidelite
    offres.crediter(course.livreur.compte, -net)
    offres.crediter_plateforme(net)


def code_correct(objet, attendu, fourni, max_essais=5):
    """Vérifie un code à 4 chiffres (retrait, récupération, livraison) : 5 essais au plus par heure
    pour une même commande ou course (sinon 10 000 combinaisons se testent en une heure)."""
    import hmac
    from django.core.cache import cache
    from rest_framework.exceptions import Throttled
    cle = f'essais_code:{objet}'
    essais = cache.get(cle, 0)
    if essais >= max_essais:
        raise Throttled(detail='Trop d’essais de code : réessayez dans une heure ou contactez le support.')
    if hmac.compare_digest(str(fourni or '').strip(), str(attendu)):
        cache.delete(cle)
        return True
    cache.set(cle, essais + 1, 3600)
    return False


def image_valide(request, champ='photo'):
    if not fichier_media_valide(request.FILES.get(champ), ['image']):
        raise ValidationError({'error': 'Photo invalide (image de 10 Mo maximum).'})


# ── Boutiques ───────────────────────────────────────────────
class BoutiqueViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = BoutiqueSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        qs = (Boutique.objects.filter(statut='active')
              .annotate(nb_produits=Count('produits', filter=Q(produits__est_disponible=True))))
        q = (self.request.query_params.get('q') or '').strip()
        if q:
            qs = qs.filter(Q(nom__icontains=q) | Q(ville__icontains=q) | Q(adresse__icontains=q))
        return qs

    def list(self, request, *args, **kwargs):
        pos = position(request)
        boutiques = list(self.get_queryset()[:200])
        if pos:
            boutiques = trier_par_distance(boutiques, pos, lambda b: b.latitude, lambda b: b.longitude)
        return Response(self.get_serializer(boutiques, many=True).data)

    @action(detail=False, methods=['get', 'post', 'patch'], url_path='ma-boutique',
            permission_classes=[permissions.IsAuthenticated])
    def ma_boutique(self, request):
        boutique = Boutique.objects.filter(proprietaire=request.user).first()
        if request.method == 'GET':
            if not boutique:
                return Response({'boutique': None})
            return Response({'boutique': BoutiqueSerializer(boutique, context={'request': request}).data})
        image_valide(request)
        if request.method == 'POST' and boutique:
            return Response({'error': 'Vous avez déjà une boutique.'}, status=400)
        if request.method == 'PATCH' and not boutique:
            return Response({'error': "Vous n'avez pas encore de boutique."}, status=404)
        serializer = BoutiqueSerializer(boutique, data=request.data, partial=request.method == 'PATCH',
                                        context={'request': request})
        serializer.is_valid(raise_exception=True)
        if not coordonnees_valides(serializer.validated_data.get('latitude', getattr(boutique, 'latitude', None)),
                                   serializer.validated_data.get('longitude', getattr(boutique, 'longitude', None))):
            return Response({'error': 'Position de la boutique requise (GPS).'}, status=400)
        boutique = serializer.save(proprietaire=request.user) if not boutique else serializer.save()
        return Response({'boutique': BoutiqueSerializer(boutique, context={'request': request}).data},
                        status=201 if request.method == 'POST' else 200)


# ── Produits ────────────────────────────────────────────────────────────────
class ProduitViewSet(viewsets.ModelViewSet):
    serializer_class = ProduitSerializer
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'categories'):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        if self.action not in ('list', 'retrieve'):
            # Écriture : uniquement les produits de sa propre boutique
            return Produit.objects.filter(boutique__proprietaire=self.request.user)
        qs = Produit.objects.select_related('boutique').filter(boutique__statut='active')
        p = self.request.query_params
        if p.get('boutique', '').isdigit():
            qs = qs.filter(boutique_id=int(p['boutique']))
        # Le propriétaire voit aussi ses produits indisponibles (?tous=1)
        proprietaire = (p.get('tous') == '1' and self.request.user.is_authenticated
                        and qs.filter(boutique__proprietaire=self.request.user).exists())
        if proprietaire:
            qs = qs.filter(boutique__proprietaire=self.request.user)
        else:
            qs = qs.filter(est_disponible=True)
        if p.get('categorie'):
            qs = qs.filter(categorie__iexact=p['categorie'].strip())
        if p.get('q', '').strip():
            q = p['q'].strip()
            qs = qs.filter(Q(nom__icontains=q) | Q(description__icontains=q))
        return qs

    def list(self, request, *args, **kwargs):
        pos = position(request)
        produits = list(self.get_queryset()[:300])
        if pos:
            produits = trier_par_distance(produits, pos, lambda o: o.boutique.latitude, lambda o: o.boutique.longitude)
        return Response(self.get_serializer(produits, many=True).data)

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def categories(self, request):
        """Catégories réellement présentes parmi les produits en vente (les plus fournies d'abord).
        ?boutique=<id> : celles d'une seule boutique ; ?miennes=1 : celles de ma boutique (tous produits)."""
        qs = Produit.objects.filter(boutique__statut='active')
        p = request.query_params
        if p.get('miennes') == '1' and request.user.is_authenticated:
            qs = Produit.objects.filter(boutique__proprietaire=request.user)
        else:
            qs = qs.filter(est_disponible=True)
            if p.get('boutique', '').isdigit():
                qs = qs.filter(boutique_id=int(p['boutique']))
        # Regroupement sans tenir compte des majuscules (« téléphonie » = « Téléphonie »)
        groupes = {}
        for ligne in qs.values('categorie').annotate(nombre=Count('id')):
            valeur = (ligne['categorie'] or 'autre').strip()
            cle = valeur.lower()
            if cle in groupes:
                groupes[cle]['nombre'] += ligne['nombre']
            else:
                groupes[cle] = {'valeur': valeur, 'label': Produit.libelle(valeur), 'nombre': ligne['nombre']}
        resultat = sorted(groupes.values(), key=lambda g: (g['valeur'] == 'autre', -g['nombre'], g['label'].lower()))
        return Response(resultat[:40])

    def perform_create(self, serializer):
        boutique = Boutique.objects.filter(proprietaire=self.request.user, statut='active').first()
        if not boutique:
            raise PermissionDenied('Créez d’abord votre boutique.')
        limite = offres.limite(self.request.user, 'max_produits')
        if limite is not None and boutique.produits.count() >= limite:
            nom = offres.regles(self.request.user)['nom']
            raise ValidationError({'error': f'Votre formule {nom} permet {limite} produits. '
                                            f'Passez à une formule supérieure pour en ajouter.'})
        image_valide(self.request)
        serializer.save(boutique=boutique)

    def perform_update(self, serializer):
        image_valide(self.request)
        serializer.save()


# ── Commandes ───────────────────────────────────────────────────────────────
class CommandeViewSet(viewsets.ModelViewSet):
    serializer_class = CommandeSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        u = self.request.user
        qs = (Commande.objects
              .select_related('boutique', 'client', 'course__livreur__compte', 'course__demandeur')
              .prefetch_related('lignes'))
        role = self.request.query_params.get('role')
        if role == 'boutique':
            return qs.filter(boutique__proprietaire=u)
        if role == 'client':
            return qs.filter(client=u)
        return qs.filter(Q(client=u) | Q(boutique__proprietaire=u))

    def create(self, request, *args, **kwargs):
        d = request.data
        boutique = Boutique.objects.filter(pk=d.get('boutique'), statut='active').first()
        if not boutique:
            return Response({'error': 'Boutique introuvable.'}, status=404)
        if boutique.proprietaire_id == request.user.id:
            return Response({'error': 'Vous ne pouvez pas commander dans votre propre boutique.'}, status=400)
        lignes = d.get('lignes') or []
        if not isinstance(lignes, list) or not 1 <= len(lignes) <= 50:
            return Response({'error': 'Panier vide ou trop grand.'}, status=400)
        mode = d.get('mode') if d.get('mode') in ('retrait', 'livraison') else 'retrait'
        if mode == 'livraison':
            if not boutique.livraison_possible:
                return Response({'error': 'Cette boutique ne livre pas.'}, status=400)
            if not coordonnees_valides(d.get('latitude'), d.get('longitude')):
                return Response({'error': 'Adresse de livraison (position GPS) requise.'}, status=400)

        with transaction.atomic():
            ids = [l.get('produit') for l in lignes if isinstance(l, dict)]
            produits = {p.id: p for p in Produit.objects.select_for_update().filter(id__in=ids, boutique=boutique, est_disponible=True)}
            total = 0
            a_creer = []
            for l in lignes:
                p = produits.get(l.get('produit') if isinstance(l, dict) else None)
                try:
                    qte = int(l.get('quantite', 0))
                except (TypeError, ValueError):
                    qte = 0
                if not p or not 1 <= qte <= 10_000:
                    return Response({'error': 'Un produit du panier n’est plus disponible ou la quantité est invalide.'}, status=400)
                if p.stock is not None and qte > p.stock:
                    return Response({'error': f'Stock insuffisant pour « {p.nom} » ({p.stock} disponible(s)).'}, status=400)
                total += p.prix * qte
                a_creer.append(LigneCommande(produit=p, nom_produit=p.nom, prix_unitaire=p.prix, quantite=qte))
            frais = 0
            if mode == 'livraison' and boutique.latitude is not None:
                km = distance_km(boutique.latitude, boutique.longitude, d['latitude'], d['longitude'])
                if km > distance_max_km():
                    return Response({'error': f'Adresse trop éloignée de la boutique ({round(km)} km).'}, status=400)
                frais = prix_course(km)
            commande = Commande.objects.create(
                client=request.user, boutique=boutique, mode=mode, note=str(d.get('note') or '')[:500],
                adresse_livraison=str(d.get('adresse_livraison') or '')[:255] if mode == 'livraison' else '',
                latitude=d.get('latitude') if mode == 'livraison' else None,
                longitude=d.get('longitude') if mode == 'livraison' else None,
                total_produits=total, frais_livraison=frais,
                remise_livraison=utiliser_credit_livraison(request.user, frais))
            for l in a_creer:
                l.commande = commande
            LigneCommande.objects.bulk_create(a_creer)
        create_notification(boutique.proprietaire, f"Nouvelle commande {reference('CMD', commande.pk)} ({total} FCFA) dans votre boutique.", 'reservation')
        return Response(CommandeSerializer(commande, context={'request': request}).data, status=201)

    def _ma_commande_boutique(self, pk):
        commande = self.get_object()
        if commande.boutique.proprietaire_id != self.request.user.id:
            raise PermissionDenied('Action réservée à la boutique.')
        return commande

    @action(detail=True, methods=['post'])
    def confirmer(self, request, pk=None):
        with transaction.atomic():
            commande = Commande.objects.select_for_update().get(pk=self._ma_commande_boutique(pk).pk)
            if commande.statut != 'en_attente':
                return Response({'error': 'Commande déjà traitée.'}, status=400)
            offres.verifier_portefeuille(request.user)
            lignes = list(commande.lignes.all())
            # Produits verrouillés, puis TOUT le stock vérifié AVANT de décrémenter : avant, une
            # réponse d'erreur au milieu de la boucle validait la transaction avec les premiers
            # produits déjà décomptés (stock perdu pour une commande non confirmée).
            produits = {p.pk: p for p in Produit.objects.select_for_update()
                        .filter(pk__in=[l.produit_id for l in lignes if l.produit_id])}
            for ligne in lignes:
                p = produits.get(ligne.produit_id)
                if p and p.stock is not None and p.stock < ligne.quantite:
                    return Response({'error': f'Stock insuffisant pour « {p.nom} ».'}, status=400)
            for ligne in lignes:
                p = produits.get(ligne.produit_id)
                if p and p.stock is not None:
                    Produit.objects.filter(pk=p.pk).update(stock=F('stock') - ligne.quantite)
            commande.statut = 'confirmee'
            commande.save(update_fields=['statut', 'date_maj'])
        create_notification(commande.client, f"Votre commande {reference('CMD', commande.pk)} chez {commande.boutique.nom} est confirmée.", 'reservation')
        return Response(CommandeSerializer(commande, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def refuser(self, request, pk=None):
        commande = self._ma_commande_boutique(pk)
        if commande.statut != 'en_attente':
            return Response({'error': 'Commande déjà traitée.'}, status=400)
        commande.statut = 'refusee'
        commande.save(update_fields=['statut', 'date_maj'])
        rendre_credit_livraison(commande.client, commande.remise_livraison)
        create_notification(commande.client, f"Votre commande {reference('CMD', commande.pk)} n'a pas pu être acceptée par {commande.boutique.nom}.", 'reservation')
        return Response(CommandeSerializer(commande, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def prete(self, request, pk=None):
        """Commande prête : retrait → le client est prévenu ; livraison → une course est créée pour un livreur."""
        with transaction.atomic():
            commande = Commande.objects.select_for_update().get(pk=self._ma_commande_boutique(pk).pk)
            if commande.statut != 'confirmee':
                return Response({'error': 'La commande doit d’abord être confirmée.'}, status=400)
            b = commande.boutique
            if commande.mode == 'livraison':
                km = distance_km(b.latitude, b.longitude, commande.latitude, commande.longitude)
                Course.objects.create(
                    demandeur=b.proprietaire, type='commande', commande=commande,
                    description=f'Commande {reference("CMD", commande.pk)} de {b.nom}',
                    adresse_depart=b.adresse, latitude_depart=b.latitude, longitude_depart=b.longitude,
                    adresse_arrivee=commande.adresse_livraison or 'Adresse du client',
                    latitude_arrivee=commande.latitude, longitude_arrivee=commande.longitude,
                    distance_km=round(km, 2), prix=commande.frais_livraison or prix_course(km),
                    remise_fidelite=commande.remise_livraison)
                commande.statut = 'en_livraison'
                message = f"Votre commande {reference('CMD', commande.pk)} est prête : un livreur va la récupérer."
            else:
                commande.statut = 'prete'
                message = f"Votre commande {reference('CMD', commande.pk)} est prête à retirer chez {b.nom}. Montrez votre code de retrait (chiffres ou QR code) dans « Mes commandes »."
            commande.save(update_fields=['statut', 'date_maj'])
        create_notification(commande.client, message, 'reservation')
        return Response(CommandeSerializer(commande, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def remettre(self, request, pk=None):
        """Retrait en boutique : la boutique saisit le code donné par le client."""
        commande = self._ma_commande_boutique(pk)
        if commande.statut != 'prete' or commande.mode != 'retrait':
            return Response({'error': 'Commande non prête pour le retrait.'}, status=400)
        if not code_correct(f'retrait:{commande.pk}', commande.code_retrait, request.data.get('code')):
            return Response({'error': 'Code de retrait incorrect.'}, status=400)
        with transaction.atomic():
            commande.statut = 'terminee'
            commande.save(update_fields=['statut', 'date_maj'])
            cloturer_commande(commande)
        return Response(CommandeSerializer(commande, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='remettre-livreur')
    def remettre_livreur(self, request, pk=None):
        """Livraison : la boutique remet le colis au livreur après avoir vérifié son code
        (saisi ou lu dans son QR code) — preuve que c'est bien le livreur attribué."""
        commande = self._ma_commande_boutique(pk)
        with transaction.atomic():
            course = Course.objects.select_for_update().filter(commande=commande).first()
            if not course or course.statut != 'acceptee':
                return Response({'error': 'Aucun livreur n’a encore accepté cette livraison.'}, status=400)
            if not code_correct(f'recuperation:{course.pk}', course.code_recuperation, request.data.get('code')):
                return Response({'error': 'Code du livreur incorrect.'}, status=400)
            course.statut = 'recuperee'
            course.save(update_fields=['statut', 'date_maj'])
        create_notification(commande.client, f"Votre commande {reference('CMD', commande.pk)} est en route. Donnez le code de livraison au livreur à l’arrivée.", 'reservation')
        return Response(CommandeSerializer(commande, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def annuler(self, request, pk=None):
        commande = self.get_object()
        if commande.client_id != request.user.id:
            raise PermissionDenied('Seul le client peut annuler sa commande.')
        if commande.statut != 'en_attente':
            return Response({'error': 'La boutique a déjà traité cette commande : contactez-la.'}, status=400)
        commande.statut = 'annulee'
        commande.save(update_fields=['statut', 'date_maj'])
        rendre_credit_livraison(commande.client, commande.remise_livraison)
        return Response(CommandeSerializer(commande, context={'request': request}).data)


# ── Livreurs (zémidjans) ─────────────────────────────────────────────────────
class LivreurViewSet(viewsets.GenericViewSet):
    serializer_class = LivreurSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Livreur.objects.select_related('compte')

    @action(detail=False, methods=['get', 'post', 'patch'])
    def moi(self, request):
        """Inscription du livreur (pièce d'identité recto ET verso obligatoires), disponibilité,
        position, et nouvel envoi des documents après un refus. La validation est faite par
        un administrateur depuis le panel admin."""
        livreur = Livreur.objects.filter(compte=request.user).first()
        if request.method == 'GET':
            return Response({'livreur': LivreurSerializer(livreur).data if livreur else None})

        from service.kyc import consommer_defi, defi_en_cours
        fichiers = {champ: request.FILES.get(champ) for champ in Livreur.DOCUMENTS}
        for f in fichiers.values():
            if not fichier_media_valide(f, ['image']):
                return Response({'error': 'Photo invalide (image de 10 Mo maximum).'}, status=400)
        fichiers = {k: v for k, v in fichiers.items() if v}
        if fichiers.get('selfie') and not defi_en_cours(request.user):
            return Response({'error': 'Le geste demandé a expiré : reprenez le selfie.'}, status=400)
        if fichiers.get('selfie'):
            fichiers['selfie_defi'] = consommer_defi(request.user) or ''

        if request.method == 'POST':
            if livreur:
                return Response({'error': 'Vous êtes déjà inscrit comme livreur.'}, status=400)
            manquants = [libelle for champ, libelle in Livreur.DOCUMENTS.items() if champ not in fichiers]
            if manquants:
                return Response({'error': 'Documents manquants : ' + ', '.join(manquants) + '.'}, status=400)
            s = LivreurSerializer(data=request.data)
            s.is_valid(raise_exception=True)
            livreur = s.save(compte=request.user, disponible=False, **fichiers)
            self._prevenir_admins(request.user)
            return Response({'livreur': LivreurSerializer(livreur).data}, status=201)

        # PATCH : disponibilité, position, zone, documents (nouvel envoi après un refus)
        if not livreur:
            return Response({'error': "Vous n'êtes pas inscrit comme livreur."}, status=404)
        champs = {}
        if fichiers:
            if livreur.statut == 'suspendu':
                return Response({'error': 'Votre compte livreur est suspendu. Contactez le support.'}, status=403)
            champs.update(fichiers)
            for k, v in fichiers.items():
                setattr(livreur, k, v)
            if livreur.statut == 'refuse' and not livreur.documents_manquants():
                champs['statut'] = 'en_attente'
                champs['motif_refus'] = ''
        if 'disponible' in request.data:
            veut = request.data.get('disponible') in (True, 'true', '1', 1)
            if veut and livreur.statut != 'valide':
                return Response({'error': 'Votre inscription doit être validée avant de recevoir des courses.'}, status=403)
            champs['disponible'] = veut
        if coordonnees_valides(request.data.get('latitude'), request.data.get('longitude')):
            champs['latitude'] = round(float(request.data['latitude']), 6)
            champs['longitude'] = round(float(request.data['longitude']), 6)
        if 'zone' in request.data:
            champs['zone'] = str(request.data['zone'])[:120]
        for k, v in champs.items():
            setattr(livreur, k, v)
        livreur.save()
        if champs.get('statut') == 'en_attente':
            self._prevenir_admins(request.user)
        return Response({'livreur': LivreurSerializer(livreur).data})

    @staticmethod
    def _prevenir_admins(compte):
        from service.utils_notifications import notifier_admins
        notifier_admins(f"Inscription livreur à vérifier (pièce d'identité) : {compte.username}.", 'systeme')


# ── Courses ─────────────────────────────────────────────────────────────────
class CourseViewSet(viewsets.ModelViewSet):
    serializer_class = CourseSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        u = self.request.user
        qs = Course.objects.select_related('livreur__compte', 'demandeur', 'commande__client', 'commande__boutique')
        # ?statut=acceptee,recuperee : seulement ces étapes (liste courte pour l'espace livreur)
        statuts = [s for s in self.request.query_params.get('statut', '').split(',') if s]
        if statuts:
            qs = qs.filter(statut__in=statuts)
        role = self.request.query_params.get('role')
        if role == 'livreur':
            return qs.filter(livreur__compte=u)
        if role == 'demandeur':
            return qs.filter(demandeur=u, type='course')
        return qs.filter(Q(demandeur=u) | Q(commande__client=u) | Q(livreur__compte=u))

    @action(detail=False, methods=['post'])
    def estimer(self, request):
        d = request.data
        if not (coordonnees_valides(d.get('latitude_depart'), d.get('longitude_depart'))
                and coordonnees_valides(d.get('latitude_arrivee'), d.get('longitude_arrivee'))):
            return Response({'error': 'Points de départ et d’arrivée requis.'}, status=400)
        km = distance_km(d['latitude_depart'], d['longitude_depart'], d['latitude_arrivee'], d['longitude_arrivee'])
        detail = detail_prix(km)
        return Response({'distance_km': round(km, 2), 'prix': detail['total'], 'detail': detail,
                         'possible': km <= distance_max_km()})

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def tarifs(self, request):
        """Barème public des courses (affiché dans l'application)."""
        return Response(bareme())

    def create(self, request, *args, **kwargs):
        d = request.data
        if not (coordonnees_valides(d.get('latitude_depart'), d.get('longitude_depart'))
                and coordonnees_valides(d.get('latitude_arrivee'), d.get('longitude_arrivee'))):
            return Response({'error': 'Points de départ et d’arrivée requis.'}, status=400)
        description = str(d.get('description') or '').strip()
        if len(description) < 3:
            return Response({'error': 'Décrivez ce qu’il faut récupérer ou livrer.'}, status=400)
        if Course.objects.filter(demandeur=request.user, statut='en_attente').count() >= 3:
            return Response({'error': 'Vous avez déjà 3 courses en attente.'}, status=429)
        km = distance_km(d['latitude_depart'], d['longitude_depart'], d['latitude_arrivee'], d['longitude_arrivee'])
        if km > distance_max_km():
            return Response({'error': f'Trajet trop long ({round(km)} km, maximum {distance_max_km()} km).'}, status=400)
        prix = prix_course(km)
        # Crédit fidélité consommé et course créée ensemble : si la création échoue, le crédit
        # n'est pas perdu (avant : consommé hors transaction)
        with transaction.atomic():
            remise = utiliser_credit_livraison(request.user, prix)
            course = Course.objects.create(
                demandeur=request.user, type='course', description=description[:500], remise_fidelite=remise,
                adresse_depart=str(d.get('adresse_depart') or 'Point de départ')[:255],
                latitude_depart=round(float(d['latitude_depart']), 6), longitude_depart=round(float(d['longitude_depart']), 6),
                adresse_arrivee=str(d.get('adresse_arrivee') or 'Point d’arrivée')[:255],
                latitude_arrivee=round(float(d['latitude_arrivee']), 6), longitude_arrivee=round(float(d['longitude_arrivee']), 6),
                distance_km=round(km, 2), prix=prix)
        return Response(CourseSerializer(course, context={'request': request}).data, status=201)

    def _livreur_valide(self):
        livreur = Livreur.objects.filter(compte=self.request.user, statut='valide').first()
        if not livreur:
            raise PermissionDenied('Réservé aux livreurs validés.')
        return livreur

    @action(detail=False, methods=['get'])
    def disponibles(self, request):
        """Courses en attente proches du livreur (position envoyée ou dernière connue)."""
        livreur = self._livreur_valide()
        pos = position(request) or ((float(livreur.latitude), float(livreur.longitude)) if livreur.latitude is not None else None)
        qs = Course.objects.filter(statut='en_attente').exclude(demandeur=request.user)
        if pos:
            # Pré-filtre en base (carré autour du livreur) avant le calcul exact des distances
            marge = RAYON_LIVREUR_KM / 111 + 0.01
            qs = qs.filter(latitude_depart__range=(pos[0] - marge, pos[0] + marge),
                           longitude_depart__range=(pos[1] - marge * 1.1, pos[1] + marge * 1.1))
        courses = list(qs.select_related('demandeur', 'livreur__compte', 'commande__client', 'commande__boutique')[:200])
        if pos:
            courses = [c for c in trier_par_distance(courses, pos, lambda c: c.latitude_depart, lambda c: c.longitude_depart)
                       if c.distance is not None and c.distance <= RAYON_LIVREUR_KM]
        data = CourseSerializer(courses, many=True, context={'request': request}).data
        for item, c in zip(data, courses):
            item['distance_livreur_km'] = round(c.distance, 2) if getattr(c, 'distance', None) is not None else None
        return Response(data)

    @action(detail=True, methods=['post'])
    def accepter(self, request, pk=None):
        livreur = self._livreur_valide()
        offres.verifier_portefeuille(request.user)
        with transaction.atomic():
            course = Course.objects.select_for_update().filter(pk=pk).first()
            if not course or course.statut != 'en_attente':
                return Response({'error': 'Course déjà prise par un autre livreur.'}, status=409)
            if course.demandeur_id == request.user.id:
                return Response({'error': 'Vous ne pouvez pas livrer votre propre course.'}, status=400)
            course.livreur = livreur
            course.statut = 'acceptee'
            course.save(update_fields=['livreur', 'statut', 'date_maj'])
        destinataire = course.commande.client if course.commande_id else course.demandeur
        create_notification(destinataire, f"Un livreur ({livreur.get_vehicule_display()} {livreur.immatriculation}) a pris votre course {reference('CRS', course.pk)}.", 'reservation')
        return Response(CourseSerializer(course, context={'request': request}).data)

    def _ma_course(self, pk):
        course = Course.objects.filter(pk=pk, livreur__compte=self.request.user).first()
        if not course:
            raise PermissionDenied('Cette course ne vous est pas attribuée.')
        return course

    @action(detail=True, methods=['post'])
    def recuperer(self, request, pk=None):
        course = self._ma_course(pk)
        if course.statut != 'acceptee':
            return Response({'error': 'Étape invalide.'}, status=400)
        if course.commande_id:
            return Response({'error': 'Pour une commande, c’est la boutique qui valide la remise avec votre code.'}, status=400)
        course.statut = 'recuperee'
        course.save(update_fields=['statut', 'date_maj'])
        destinataire = course.commande.client if course.commande_id else course.demandeur
        create_notification(destinataire, f"Votre course {reference('CRS', course.pk)} est en route. Donnez le code de livraison au livreur à l’arrivée.", 'reservation')
        return Response(CourseSerializer(course, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def livrer(self, request, pk=None):
        """Le livreur saisit le code donné par le destinataire : preuve de remise."""
        with transaction.atomic():
            course = Course.objects.select_for_update().get(pk=self._ma_course(pk).pk)
            if course.statut != 'recuperee':
                return Response({'error': 'Récupérez d’abord l’objet.'}, status=400)
            if not code_correct(f'livraison:{course.pk}', course.code_livraison, request.data.get('code')):
                return Response({'error': 'Code de livraison incorrect.'}, status=400)
            course.statut = 'livree'
            course.save(update_fields=['statut', 'date_maj'])
            cloturer_course(course)
            if course.commande_id:
                Commande.objects.filter(pk=course.commande_id).update(statut='terminee')
                cloturer_commande(Commande.objects.select_related('boutique__proprietaire').get(pk=course.commande_id))
        return Response(CourseSerializer(course, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def annuler(self, request, pk=None):
        with transaction.atomic():
            course = Course.objects.select_for_update().filter(pk=pk, demandeur=request.user).first()
            if not course:
                raise PermissionDenied('Course introuvable.')
            if course.statut != 'en_attente':
                return Response({'error': 'Un livreur a déjà pris la course : contactez-le.'}, status=400)
            course.statut = 'annulee'
            course.save(update_fields=['statut', 'date_maj'])
            rendre_credit_livraison(course.demandeur, course.remise_fidelite)
        return Response(CourseSerializer(course, context={'request': request}).data)
