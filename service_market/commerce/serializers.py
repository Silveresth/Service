from rest_framework import serializers

from service.utils import reference

from .models import Boutique, Commande, Course, LigneCommande, Livreur, Produit


def url_fichier(champ, request):
    if not champ:
        return None
    url = champ.url
    if url.startswith('http') or not request:
        return url
    return request.build_absolute_uri(url)


def nom_compte(compte):
    return (compte.get_full_name() or compte.username) if compte else ''


class BoutiqueSerializer(serializers.ModelSerializer):
    photo_url = serializers.SerializerMethodField()
    nb_produits = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()

    class Meta:
        model = Boutique
        fields = ['id', 'nom', 'description', 'telephone', 'adresse', 'ville', 'latitude', 'longitude',
                  'photo', 'photo_url', 'livraison_possible', 'statut', 'nb_produits', 'distance_km', 'date_creation']
        read_only_fields = ['id', 'statut', 'date_creation']
        extra_kwargs = {'photo': {'write_only': True, 'required': False}}

    def get_photo_url(self, obj):
        return url_fichier(obj.photo, self.context.get('request'))

    def get_nb_produits(self, obj):
        return getattr(obj, 'nb_produits', None)

    def get_distance_km(self, obj):
        d = getattr(obj, 'distance', None)
        return round(d, 2) if d is not None else None


class ProduitSerializer(serializers.ModelSerializer):
    photo_url = serializers.SerializerMethodField()
    boutique_nom = serializers.CharField(source='boutique.nom', read_only=True)
    boutique_ville = serializers.CharField(source='boutique.ville', read_only=True)
    categorie_label = serializers.CharField(source='libelle_categorie', read_only=True)
    unite_label = serializers.CharField(source='get_unite_display', read_only=True)
    distance_km = serializers.SerializerMethodField()

    class Meta:
        model = Produit
        fields = ['id', 'boutique', 'boutique_nom', 'boutique_ville', 'nom', 'description', 'categorie', 'categorie_label',
                  'prix', 'unite', 'unite_label', 'stock', 'photo', 'photo_url', 'est_disponible', 'distance_km', 'date_maj']
        read_only_fields = ['id', 'boutique', 'date_maj']
        extra_kwargs = {'photo': {'write_only': True, 'required': False}}

    def get_photo_url(self, obj):
        return url_fichier(obj.photo, self.context.get('request'))

    def get_distance_km(self, obj):
        d = getattr(obj, 'distance', None)
        return round(d, 2) if d is not None else None

    def validate_prix(self, v):
        if not 1 <= v <= 50_000_000:
            raise serializers.ValidationError('Prix invalide.')
        return v

    def validate_categorie(self, v):
        """Rayon libre : espaces superflus retirés, majuscule initiale (anciens codes conservés)."""
        v = ' '.join((v or '').split())[:60]
        if not v:
            return 'autre'
        if v.lower() in Produit.LIBELLES_CATEGORIES:
            return v.lower()
        return v[0].upper() + v[1:]


class LigneCommandeSerializer(serializers.ModelSerializer):
    sous_total = serializers.IntegerField(read_only=True)

    class Meta:
        model = LigneCommande
        fields = ['id', 'produit', 'nom_produit', 'prix_unitaire', 'quantite', 'sous_total']


class LivreurSerializer(serializers.ModelSerializer):
    """Profil du livreur vu par lui-même (les photos de la pièce d'identité ne sont jamais renvoyées)."""
    nom = serializers.SerializerMethodField()
    telephone = serializers.CharField(source='compte.telephone', read_only=True)
    documents_envoyes = serializers.SerializerMethodField()
    documents_manquants = serializers.SerializerMethodField()

    class Meta:
        model = Livreur
        fields = ['id', 'nom', 'telephone', 'vehicule', 'immatriculation', 'zone', 'statut', 'motif_refus', 'disponible',
                  'latitude', 'longitude', 'documents_envoyes', 'documents_manquants', 'date_inscription']
        read_only_fields = ['id', 'statut', 'motif_refus', 'date_inscription']

    def get_nom(self, obj):
        return nom_compte(obj.compte)

    def get_documents_envoyes(self, obj):
        return not obj.documents_manquants()

    def get_documents_manquants(self, obj):
        return obj.documents_manquants()


class LivreurAdminSerializer(LivreurSerializer):
    """Vue administrateur : identité complète et photos recto / verso pour la vérification."""
    email = serializers.EmailField(source='compte.email', read_only=True)
    username = serializers.CharField(source='compte.username', read_only=True)
    reference = serializers.SerializerMethodField()
    documents = serializers.SerializerMethodField()
    nb_courses_livrees = serializers.SerializerMethodField()

    class Meta(LivreurSerializer.Meta):
        fields = LivreurSerializer.Meta.fields + ['email', 'username', 'reference', 'documents', 'selfie_defi',
                                                  'nb_courses_livrees']

    def get_documents(self, obj):
        """Tous les documents à contrôler : [{champ, libelle, url}] (url nulle si absent)."""
        request = self.context.get('request')
        return [{'champ': champ, 'libelle': libelle, 'url': url_fichier(getattr(obj, champ), request)}
                for champ, libelle in Livreur.DOCUMENTS.items()]

    def get_reference(self, obj):
        return reference('LIV', obj.pk)

    def get_nb_courses_livrees(self, obj):
        if hasattr(obj, 'nb_livrees'):  # annoté par la liste d'administration (pas de requête par livreur)
            return obj.nb_livrees
        return obj.courses.filter(statut='livree').count()


class CourseSerializer(serializers.ModelSerializer):
    reference = serializers.SerializerMethodField()
    livreur = serializers.SerializerMethodField()
    demandeur_nom = serializers.SerializerMethodField()
    statut_label = serializers.CharField(source='get_statut_display', read_only=True)
    code_livraison = serializers.SerializerMethodField()
    code_recuperation = serializers.SerializerMethodField()
    telephone_destinataire = serializers.SerializerMethodField()
    depart = serializers.SerializerMethodField()
    a_payer = serializers.SerializerMethodField()
    gain_livreur = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = ['id', 'reference', 'type', 'commande', 'description', 'adresse_depart', 'latitude_depart', 'longitude_depart',
                  'adresse_arrivee', 'latitude_arrivee', 'longitude_arrivee', 'distance_km', 'prix', 'statut',
                  'statut_label', 'livreur', 'demandeur_nom', 'code_livraison', 'code_recuperation',
                  'telephone_destinataire', 'depart', 'remise_fidelite', 'a_payer', 'commission',
                  'gain_livreur', 'date_creation', 'date_maj']
        read_only_fields = fields

    def _user(self):
        return getattr(self.context.get('request'), 'user', None)

    def _est_livreur_attribue(self, obj):
        user = self._user()
        return bool(user and obj.livreur and obj.livreur.compte_id == user.id)

    def get_reference(self, obj):
        return reference('CRS', obj.pk)

    def get_a_payer(self, obj):
        """Montant que le destinataire remet au livreur (prix − bon de livraison)."""
        return obj.prix - obj.remise_fidelite

    def get_gain_livreur(self, obj):
        """Ce que le livreur garde une fois la part de la plateforme déduite."""
        from service.offres import COMMISSION_COURSE
        return obj.prix - round(obj.prix * COMMISSION_COURSE / 100)

    def get_telephone_destinataire(self, obj):
        # Uniquement pour le livreur attribué, pendant la course
        if not (self._est_livreur_attribue(obj) and obj.statut in ('acceptee', 'recuperee')):
            return None
        return (obj.commande.client if obj.commande_id else obj.demandeur).telephone

    def get_depart(self, obj):
        """Lieu de récupération : pour une commande, la boutique (nom et téléphone publics)."""
        if obj.commande_id:
            b = obj.commande.boutique
            return {'nom': b.nom, 'telephone': b.telephone, 'adresse': b.adresse}
        return {'nom': obj.adresse_depart, 'telephone': None, 'adresse': obj.adresse_depart}

    def get_livreur(self, obj):
        if not obj.livreur:
            return None
        return {'nom': nom_compte(obj.livreur.compte), 'vehicule': obj.livreur.get_vehicule_display(),
                'immatriculation': obj.livreur.immatriculation, 'telephone': obj.livreur.compte.telephone}

    def get_demandeur_nom(self, obj):
        return nom_compte(obj.demandeur)

    def get_code_livraison(self, obj):
        # Le code de livraison n'est connu que du destinataire, jamais du livreur
        user = self._user()
        destinataire = obj.commande.client_id if obj.commande_id else obj.demandeur_id
        return obj.code_livraison if user and user.id == destinataire else None

    def get_code_recuperation(self, obj):
        # Code que le livreur présente à la boutique pour récupérer la commande
        if obj.commande_id and self._est_livreur_attribue(obj) and obj.statut == 'acceptee':
            return obj.code_recuperation
        return None


class CommandeSerializer(serializers.ModelSerializer):
    lignes = LigneCommandeSerializer(many=True, read_only=True)
    boutique = serializers.SerializerMethodField()
    client_nom = serializers.SerializerMethodField()
    client_telephone = serializers.SerializerMethodField()
    statut_label = serializers.CharField(source='get_statut_display', read_only=True)
    total = serializers.IntegerField(read_only=True)
    course = serializers.SerializerMethodField()
    code_retrait = serializers.SerializerMethodField()
    reference = serializers.SerializerMethodField()

    class Meta:
        model = Commande
        fields = ['id', 'reference', 'boutique', 'client_nom', 'client_telephone', 'statut', 'statut_label', 'mode',
                  'adresse_livraison', 'latitude', 'longitude', 'note', 'lignes', 'total_produits', 'frais_livraison',
                  'remise_livraison',
                  'total', 'code_retrait', 'course', 'date_creation', 'date_maj']
        read_only_fields = fields

    def _user(self):
        request = self.context.get('request')
        return getattr(request, 'user', None)

    def get_reference(self, obj):
        return reference('CMD', obj.pk)

    def get_boutique(self, obj):
        b = obj.boutique
        return {'id': b.id, 'nom': b.nom, 'telephone': b.telephone, 'adresse': b.adresse,
                'latitude': b.latitude, 'longitude': b.longitude}

    def get_client_nom(self, obj):
        return nom_compte(obj.client)

    def get_client_telephone(self, obj):
        # Visible par la boutique (pour la livraison / le retrait) uniquement une fois la commande acceptée
        user = self._user()
        if user and user.id == obj.boutique.proprietaire_id and obj.statut not in ('en_attente', 'refusee', 'annulee'):
            return obj.client.telephone
        return None

    def get_code_retrait(self, obj):
        user = self._user()
        return obj.code_retrait if user and user.id == obj.client_id else None

    def get_course(self, obj):
        course = getattr(obj, 'course', None)
        if not course:
            return None
        return CourseSerializer(course, context=self.context).data
