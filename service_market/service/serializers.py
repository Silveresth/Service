import re

from rest_framework import serializers

from .models import (
    Atelier, Blocage, Categorie, Client, Compte, DemandeRetrait, Evaluation, Favori, Message, Notification, Paiement,
    Prestataire, PrestatairePortfolio, Reservation, Service, ServiceImage, Signalement, SignalementContenu,
)
from .utils import check_email_existence, comptes_par_telephone, reference


def url_absolue(fichier, request):
    """Adresse complète d'un fichier (Cloudinary renvoie déjà une adresse absolue)."""
    if not fichier:
        return None
    url = fichier.url
    if url.startswith('http') or not request:
        return url
    return request.build_absolute_uri(url)


# Coordonnées masquées tant que la réservation n'est pas confirmée (modèle économique :
# pas d'échange de numéro avant paiement). Expressions compilées une seule fois.
_MOTIF_TELEPHONE = re.compile(r'(?:\+228|228)?\s*(?:[0-9]\s*){8}')
_MOTIF_EMAIL = re.compile(r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+')
STATUTS_COORDONNEES_VISIBLES = ('confirmee', 'terminee')


def masquer_coordonnees(texte):
    if not texte:
        return texte
    return _MOTIF_EMAIL.sub('[EMAIL MASQUÉ]', _MOTIF_TELEPHONE.sub('[NUMÉRO MASQUÉ]', texte))


def _est_admin(context):
    request = context.get('request')
    user = getattr(request, 'user', None)
    return bool(user and (user.is_staff or user.is_superuser))


class CompteSerializer(serializers.ModelSerializer):
    client_abonnement = serializers.SerializerMethodField()
    reference = serializers.SerializerMethodField()

    class Meta:
        model = Compte
        fields = ['id', 'reference', 'username', 'email', 'first_name', 'last_name',
                  'telephone', 'adresse', 'type_compte', 'is_staff', 'is_active', 'date_joined',
                  'client_abonnement', 'photo_profil', 'telephone_verifie',
                  'formule', 'formule_expiration', 'solde', 'entreprise_statut', 'raison_sociale']

        # SÉCURITÉ : ces champs ne changent QUE par les actions dédiées du serveur
        # (avant, cette liste était du code mort : is_staff, solde… étaient modifiables).
        read_only_fields = ['id', 'username', 'date_joined', 'is_staff', 'is_active', 'telephone_verifie',
                            'type_compte', 'formule', 'formule_expiration', 'solde', 'entreprise_statut',
                            'raison_sociale']

    def get_reference(self, obj):
        return reference('CPT', obj.pk)

    # Portefeuille et formule : visibles uniquement par le titulaire du compte (ce sérialiseur
    # est aussi imbriqué dans les réservations, vues par l'autre partie)
    CHAMPS_PRIVES = ('formule', 'formule_expiration', 'solde', 'entreprise_statut')

    def to_representation(self, obj):
        data = super().to_representation(obj)
        request = self.context.get('request')
        if not (request and getattr(request.user, 'pk', None) == obj.pk):
            for champ in self.CHAMPS_PRIVES:
                data.pop(champ, None)
        return data

    def get_client_abonnement(self, obj):
        # Les clients n'ont plus d'abonnement (tout est gratuit) : valeur gardée pour les anciennes versions
        if obj.type_compte == 'client':
            return {'type_abonnement': 'gratuit', 'date_expiration_abonnement': None}
        return None


class CompteUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Compte
        fields = ['first_name', 'last_name', 'email', 'telephone', 'adresse', 'photo_profil', 'type_compte']

    def validate_email(self, value):
        qs = Compte.objects.filter(email=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Un compte existe déjà avec cet email.")
        is_valid, err_msg = check_email_existence(value)
        if not is_valid:
            raise serializers.ValidationError(err_msg)
        return value


# ── Auth ──────────────────────────────────────────────────────────
class ValidationInscriptionMixin:
    """Règles communes aux inscriptions client / prestataire.
    - unicité insensible à la casse (« Bob » et « bob » ne peuvent plus coexister :
      la connexion, insensible à la casse, aurait ouvert le mauvais compte) ;
    - numéro de téléphone unique (la connexion par téléphone doit être non ambiguë) ;
    - mot de passe soumis aux validateurs Django (8 caractères min., pas trop courant,
      pas entièrement numérique, différent du nom)."""

    def validate_username(self, value):
        value = value.strip()
        if not value:
            return value  # généré à partir du prénom (voir validate)
        import re
        if not re.match(r'^[a-zA-Z0-9_.-]{3,150}$', value):
            raise serializers.ValidationError(
                "3 caractères minimum : lettres, chiffres, points, tirets ou underscores.")
        if Compte.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("Ce nom d'utilisateur est déjà pris.")
        return value

    def validate_email(self, value):
        value = (value or '').strip().lower()
        if not value:
            return None  # email facultatif ; NULL et non '' (champ unique)
        if Compte.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Un compte existe déjà avec cet email.")
        is_valid, err_msg = check_email_existence(value)
        if not is_valid:
            raise serializers.ValidationError(err_msg)
        return value

    @staticmethod
    def _username_libre(prenom):
        """Nom d'utilisateur généré (l'utilisateur se connecte avec son téléphone)."""
        import re
        import secrets
        base = re.sub(r'[^a-z0-9]', '', (prenom or '').lower())[:20] or 'membre'
        while True:
            candidat = f"{base}{secrets.randbelow(9000) + 1000}"
            if not Compte.objects.filter(username__iexact=candidat).exists():
                return candidat

    def validate_telephone(self, value):
        value = value.strip()
        if len(''.join(c for c in value if c.isdigit())) < 8:
            raise serializers.ValidationError("Numéro de téléphone invalide.")
        if comptes_par_telephone(value).exists():
            raise serializers.ValidationError("Ce numéro de téléphone est déjà utilisé par un autre compte.")
        return value

    def validate(self, attrs):
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError
        if not attrs.get('username'):
            attrs['username'] = self._username_libre(attrs.get('first_name'))
        candidat = Compte(username=attrs.get('username', ''), email=attrs.get('email', ''),
                          first_name=attrs.get('first_name', ''), last_name=attrs.get('last_name', ''))
        try:
            validate_password(attrs.get('password', ''), user=candidat)
        except DjangoValidationError as e:
            raise serializers.ValidationError({'password': list(e.messages)})
        return attrs


class RegisterClientSerializer(ValidationInscriptionMixin, serializers.Serializer):
    # Seuls le prénom, le téléphone et le mot de passe sont obligatoires
    username   = serializers.CharField(required=False, allow_blank=True, default='')
    email      = serializers.EmailField(required=False, allow_blank=True, allow_null=True, default=None)
    first_name = serializers.CharField()
    last_name  = serializers.CharField(required=False, allow_blank=True, default='')
    telephone  = serializers.CharField()
    adresse    = serializers.CharField(required=False, allow_blank=True, default='')
    password   = serializers.CharField(write_only=True, max_length=128)


    def create(self, validated_data):
        password = validated_data.pop('password')
        compte = Compte(**validated_data)
        compte.type_compte = 'client'
        compte.set_password(password)
        compte.save()
        Client.objects.get_or_create(user=compte)
        return compte


class RegisterPrestataireSerializer(ValidationInscriptionMixin, serializers.Serializer):
    username      = serializers.CharField(required=False, allow_blank=True, default='')
    email         = serializers.EmailField(required=False, allow_blank=True, allow_null=True, default=None)
    first_name    = serializers.CharField()
    last_name     = serializers.CharField(required=False, allow_blank=True, default='')
    telephone     = serializers.CharField()
    adresse       = serializers.CharField(required=False, allow_blank=True, default='')
    password      = serializers.CharField(write_only=True, max_length=128)
    specialite    = serializers.CharField()
    numero_flooz  = serializers.CharField(required=False, allow_blank=True, default='')
    numero_mix    = serializers.CharField(required=False, allow_blank=True, default='')


    def create(self, validated_data):
        password     = validated_data.pop('password')
        specialite   = validated_data.pop('specialite')
        numero_flooz = validated_data.pop('numero_flooz', '')
        numero_mix   = validated_data.pop('numero_mix', '')
        compte = Compte(**validated_data)
        compte.type_compte = 'prestataire'
        compte.set_password(password)
        compte.save()
        
        # Get the profile created by post_save or create it, then update fields
        prestataire, created = Prestataire.objects.get_or_create(user=compte)
        prestataire.specialite = specialite
        prestataire.numero_flooz = numero_flooz
        prestataire.numero_mix = numero_mix
        prestataire.save()
        return compte


# ── Categorie ────────────────────────────────────────────────────
class CategorieSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categorie
        fields = ['id', 'nom', 'icone']


class PrestatairePortfolioSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = PrestatairePortfolio
        fields = ['id', 'image', 'image_url', 'description']

    def get_image_url(self, obj):
        return url_absolue(obj.image, self.context.get('request'))


# ── Prestataire ──────────────────────────────────────────────────
def precharger_stats_prestataires(context, prestataires):
    """Statistiques de tous les prestataires d'une réponse, en UNE requête, mémorisées
    dans le contexte (partagé par les sérialiseurs imbriqués)."""
    from .requetes import stats_prestataires
    if not isinstance(context, dict):
        return
    cache = context.setdefault('_stats_prestataires', {})
    a_charger = {p.pk for p in prestataires
                 if p is not None and p.pk not in cache and not hasattr(p, 'annotated_services_count')}
    cache.update(stats_prestataires(a_charger))


class ListeAvecStatsPrestataires(serializers.ListSerializer):
    """Liste qui précharge les statistiques de TOUS ses prestataires avant de les sérialiser
    (avant : une requête d'agrégat par prestataire affiché)."""
    chemin_prestataire = None  # attribut menant au prestataire (None : l'objet lui-même)

    def to_representation(self, data):
        objets = list(data.all() if hasattr(data, 'all') else data)
        chemin = self.chemin_prestataire
        precharger_stats_prestataires(self.context, [getattr(o, chemin) if chemin else o for o in objets])
        return super().to_representation(objets)


def liste_avec_stats(chemin=None):
    return type('ListeStatsPrestataires', (ListeAvecStatsPrestataires,), {'chemin_prestataire': chemin})
class PrestataireSerializer(serializers.ModelSerializer):
    user = CompteSerializer(read_only=True)
    photo_url = serializers.SerializerMethodField()
    services_count = serializers.SerializerMethodField()
    note_moyenne = serializers.SerializerMethodField()
    reservations_count = serializers.SerializerMethodField()
    portfolio = PrestatairePortfolioSerializer(many=True, read_only=True)
    abonnements_payes = serializers.SerializerMethodField()
    badges = serializers.SerializerMethodField()
    document_identite_url = serializers.SerializerMethodField()
    document_identite_verso_url = serializers.SerializerMethodField()
    selfie_url = serializers.SerializerMethodField()
    photo_atelier_url = serializers.SerializerMethodField()
    document_certification_url = serializers.SerializerMethodField()

    class Meta:
        model = Prestataire
        fields = ['id', 'user', 'specialite', 'numero_flooz', 'numero_mix', 'photo', 'photo_url', 'solde',
                  'services_count', 'note_moyenne', 'reservations_count', 'statut_activite', 'portfolio',
                  'type_abonnement', 'date_expiration_abonnement',
                  'abonnement_paye_type', 'abonnement_paye_expiration', 'abonnements_payes', 'badges',
                  'statut_verification', 'motif_rejet_kyc', 'document_identite', 'document_identite_url',
                  'document_identite_verso', 'document_identite_verso_url', 'selfie_url', 'selfie_defi', 'photo_atelier_url',
                  'document_certification', 'document_certification_url',
                  'type_lieu', 'nom_atelier', 'adresse', 'ville', 'jours_travail', 'moyen_transport', 'annees_experience']
        # SÉCURITÉ : ces champs ne sont modifiables que par le backend (paiements,
        # abonnements, validation KYC par un admin). Sans cela, un prestataire
        # pouvait faire PATCH /prestataire/profil/ {"solde": 1000000} puis retirer l'argent.
        read_only_fields = ['solde', 'type_abonnement', 'date_expiration_abonnement',
                            'abonnement_paye_type', 'abonnement_paye_expiration',
                            'statut_verification', 'motif_rejet_kyc', 'document_identite', 'document_identite_verso',
                            'selfie_defi', 'document_certification']
        list_serializer_class = liste_avec_stats()

    def _url(self, champ):
        return url_absolue(champ, self.context.get('request'))

    def get_selfie_url(self, obj):
        return self._url(obj.selfie)

    def get_photo_atelier_url(self, obj):
        return self._url(obj.photo_atelier)

    def get_document_identite_verso_url(self, obj):
        return self._url(obj.document_identite_verso)

    def get_abonnements_payes(self, obj):
        # Formule payante en cours (une seule à la fois, au niveau du compte)
        if obj.type_abonnement != 'gratuit' and obj.date_expiration_abonnement:
            return {obj.type_abonnement: obj.date_expiration_abonnement}
        return {}

    def get_photo_url(self, obj):
        return self._url(obj.photo)

    def get_document_identite_url(self, obj):
        return self._url(obj.document_identite)

    def get_document_certification_url(self, obj):
        return self._url(obj.document_certification)

    def _stats(self, obj):
        """Statistiques du prestataire : annotées par la requête de la vue (requetes.py),
        sinon préchargées pour toute la liste, sinon calculées une fois et mémorisées."""
        if hasattr(obj, 'annotated_services_count'):
            return {
                'services_count': obj.annotated_services_count,
                'reservations_count': obj.annotated_reservations_count,
                'terminees': getattr(obj, 'annotated_terminees', 0),
                'note_moyenne': obj.annotated_note_moyenne,
            }
        cache = self.context.setdefault('_stats_prestataires', {}) if isinstance(self.context, dict) else {}
        if obj.pk not in cache:
            from .requetes import stats_prestataires
            cache.update(stats_prestataires([obj.pk]))
        return cache[obj.pk]

    def get_services_count(self, obj):
        return self._stats(obj)['services_count']

    def get_note_moyenne(self, obj):
        return self._stats(obj)['note_moyenne'] or None

    def get_reservations_count(self, obj):
        return self._stats(obj)['reservations_count']

    def get_badges(self, obj):
        badges_list = []

        # 1. Top Prestataire (Note moyenne >= 4.5 et au moins 3 réservations)
        note = self.get_note_moyenne(obj)
        res_count = self.get_reservations_count(obj)
        if note and note >= 4.5 and res_count >= 3:
            badges_list.append({
                'id': 'top_prestataire',
                'label': 'Top Prestataire',
                'icon': 'bi-trophy-fill',
                'color': '#b45309',
                'bg': '#fef3c7',
                'border': '#fde68a'
            })
            
        # 2. Très Réactif (Ratio de complétion des interventions >= 80% sur au moins 3 réservations)
        completed_res = self._stats(obj)['terminees']
        if res_count >= 3 and completed_res / res_count >= 0.8:
            badges_list.append({
                'id': 'tres_reactif',
                'label': 'Très Réactif',
                'icon': 'bi-lightning-charge-fill',
                'color': '#7c3aed',
                'bg': '#ede9fe',
                'border': '#ddd6fe'
            })
            
        # 3. Certifié (Au moins 5 réservations terminées avec succès)
        if completed_res >= 5:
            badges_list.append({
                'id': 'certifie',
                'label': 'Certifié',
                'icon': 'bi-patch-check-fill',
                'color': '#0284c7',
                'bg': '#e0f2fe',
                'border': '#bae6fd'
            })
            
        # 4. Formule (Pro ou Entreprise vérifiée)
        if obj.type_abonnement == 'entreprise':
            badges_list.append({
                'id': 'entreprise',
                'label': 'Entreprise vérifiée',
                'icon': 'bi-building-check',
                'color': '#7c3aed',
                'bg': '#ede9fe',
                'border': '#ddd6fe'
            })
        elif obj.type_abonnement == 'pro':
            badges_list.append({
                'id': 'pro',
                'label': 'Membre Pro',
                'icon': 'bi-shield-check',
                'color': '#059669',
                'bg': '#d1fae5',
                'border': '#a7f3d0'
            })

        # 5. Disponible (Statut d'activité en temps réel)
        if obj.statut_activite == 'disponible':
            badges_list.append({
                'id': 'disponible',
                'label': 'Disponible',
                'icon': 'bi-check-circle-fill',
                'color': '#16a34a',
                'bg': '#f0fdf4',
                'border': '#bbf7d0'
            })

        return badges_list


class PublicCompteSerializer(serializers.ModelSerializer):
    """Identité publique d'un utilisateur : jamais d'email, téléphone ni adresse."""
    class Meta:
        model = Compte
        fields = ['id', 'username', 'first_name', 'last_name', 'photo_profil', 'date_joined']
        read_only_fields = fields


class PublicPrestataireSerializer(PrestataireSerializer):
    """Profil prestataire exposé publiquement (listes de services, ateliers,
    favoris, page profil). Exclut le solde, les numéros Mobile Money, les
    documents KYC et l'historique d'abonnement."""
    user = PublicCompteSerializer(read_only=True)

    class Meta(PrestataireSerializer.Meta):
        fields = ['id', 'user', 'specialite', 'photo', 'photo_url',
                  'services_count', 'note_moyenne', 'reservations_count', 'statut_activite', 'portfolio',
                  'type_abonnement', 'badges', 'statut_verification',
                  'type_lieu', 'nom_atelier', 'ville', 'jours_travail', 'moyen_transport', 'annees_experience']
        read_only_fields = fields


class DemandeRetraitSerializer(serializers.ModelSerializer):
    prestataire_nom = serializers.SerializerMethodField()

    class Meta:
        model = DemandeRetrait
        fields = ['id', 'prestataire', 'prestataire_nom', 'montant', 'methode', 'numero_paiement',
                  'statut', 'date_demande', 'date_validation', 'notes_admin']
        read_only_fields = ['id', 'prestataire', 'date_demande', 'date_validation', 'statut']

    def validate_montant(self, value):
        if value <= 0:
            raise serializers.ValidationError("Le montant du retrait doit être strictement supérieur à 0.")
        if value < 100:
            raise serializers.ValidationError("Le montant minimum de retrait est de 100 FCFA.")
        if value != value.to_integral_value():
            # Le franc CFA (XOF) n'a pas de subdivision : montants entiers uniquement (ISO 4217)
            raise serializers.ValidationError("Le montant doit être un nombre entier de FCFA.")
        return value

    def validate_numero_paiement(self, value):
        from .utils import normaliser_telephone_togo
        numero = normaliser_telephone_togo(value)
        if not numero:
            raise serializers.ValidationError("Numéro Mobile Money togolais invalide (8 chiffres).")
        return numero

    def get_prestataire_nom(self, obj):
        user = obj.prestataire.user
        return user.get_full_name() or user.username


# ── Client ────────────────────────────────────────────────────
class ClientSerializer(serializers.ModelSerializer):
    user = CompteSerializer(read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = Client
        fields = ['user', 'username']


class ServiceImageSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ServiceImage
        fields = ['id', 'image', 'image_url']

    def get_image_url(self, obj):
        return url_absolue(obj.image, self.context.get('request'))


# ── Service ──────────────────────────────────────────────────────
class ServiceSerializer(serializers.ModelSerializer):
    # Profil public uniquement (pas de solde, KYC, téléphone…)
    prestataire = PublicPrestataireSerializer(read_only=True)

    prestataire_id = serializers.IntegerField(source='prestataire.id', read_only=True)
    prestataire_nom = serializers.SerializerMethodField()
    categorie   = CategorieSerializer(read_only=True)

    categorie_id = serializers.PrimaryKeyRelatedField(
        queryset=Categorie.objects.all(), source='categorie',
        write_only=True, required=False, allow_null=True
    )
    # Alias for backward compatibility
    est_actif = serializers.BooleanField(source='disponibilite', read_only=True)
    image_url = serializers.SerializerMethodField()
    model_3d_url = serializers.SerializerMethodField()
    has_ar = serializers.SerializerMethodField()
    note_avg = serializers.SerializerMethodField()
    nb_notes = serializers.SerializerMethodField()
    images = ServiceImageSerializer(many=True, read_only=True)

    prix = serializers.SerializerMethodField()

    def get_prix(self, obj):
        # Le tarif est affiché sous forme de libellé (« Prix sur devis »).
        return "Prix sur devis"

    class Meta:
        model = Service
        fields = [
            'id', 'nom', 'description', 'prix', 'disponibilite', 'est_actif',
            'prestataire',
            'prestataire_id', 'prestataire_nom',
            'categorie', 'categorie_id',
            'image', 'image_url', 'model_3d', 'model_3d_url', 'has_ar',
            'note_avg', 'nb_notes', 'images',
        ]
        list_serializer_class = liste_avec_stats('prestataire')

    def get_prestataire_nom(self, obj):
        user = obj.prestataire.user
        return user.get_full_name() or user.username

    def get_model_3d_url(self, obj):
        return url_absolue(obj.model_3d, self.context.get('request'))

    def get_has_ar(self, obj):
        return bool(obj.model_3d)

    def get_image_url(self, obj):
        return url_absolue(obj.image, self.context.get('request'))

    def _notes(self, obj):
        """(moyenne, nombre d'avis) : annotés par requetes.services_publics, sinon UNE requête."""
        if hasattr(obj, 'annotated_note_avg'):
            return obj.annotated_note_avg, obj.annotated_nb_notes
        if not hasattr(obj, '_notes_cache'):
            from django.db.models import Avg, Count
            r = Evaluation.objects.filter(reservation__service=obj).aggregate(m=Avg('note'), n=Count('id'))
            obj._notes_cache = (r['m'], r['n'])
        return obj._notes_cache

    def get_note_avg(self, obj):
        return self._notes(obj)[0] or None

    def get_nb_notes(self, obj):
        return self._notes(obj)[1]


# ── Paiement ────────────────────────────────────────────────────
class PaiementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Paiement
        fields = ['id', 'methode', 'montant_total', 'montant_prestataire',
                  'montant_frais', 'numero_client', 'numero_prestataire',
                  'numero_admin', 'transaction_ref', 'ussd_prestataire',
                  'ussd_admin', 'statut', 'date_paiement']
        read_only_fields = ['id', 'date_paiement']


# ── Evaluation ──────────────────────────────────────────────────
class ReservationMinSerializer(serializers.ModelSerializer):
    class Meta:
        model = Reservation
        fields = ['id', 'statut', 'montant']

class ServiceMinSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = ['id', 'nom']

class ClientMinSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    class Meta:
        model = Client
        fields = ['id', 'user', 'username']

# Serializer for evaluation
class EvaluationSerializer(serializers.ModelSerializer):
    service_nom     = serializers.SerializerMethodField()
    prestataire     = serializers.SerializerMethodField()
    client          = serializers.SerializerMethodField()
    prestataire_nom = serializers.SerializerMethodField()
    client_nom      = serializers.SerializerMethodField()

    class Meta:
        model  = Evaluation
        fields = ['id', 'note', 'commentaire', 'date_eval',
                  'service_nom', 'prestataire', 'client',
                  'prestataire_nom', 'client_nom']

    def _get_first_reservation(self, obj):
        """Réservation évaluée (relation inverse Reservation.evaluation), lue UNE fois par
        évaluation et préchargée par la vue (requetes.evaluations_detaillees) ; avant :
        jusqu'à 5 lectures de la réservation par évaluation, plus ses relations."""
        if not hasattr(obj, '_reservation_cache'):
            resas = list(obj.reservation.all()[:1])
            obj._reservation_cache = resas[0] if resas else None
        return obj._reservation_cache

    def get_service_nom(self, obj):
        res = self._get_first_reservation(obj)
        return res.service.nom if res else None

    def get_prestataire(self, obj):
        res = self._get_first_reservation(obj)
        if not res:
            return None
        user = res.service.prestataire.user
        return user.get_full_name() or user.username

    def get_client(self, obj):
        """Nom de l'auteur de l'avis. Publiquement : « Prénom N. » (pratique
        standard de protection des données pour les avis) ; nom complet pour
        les administrateurs uniquement."""
        res = self._get_first_reservation(obj)
        if not res:
            return None
        user = res.client.user
        if _est_admin(self.context):
            return user.get_full_name() or user.username
        if user.first_name:
            initiale = f" {user.last_name[0].upper()}." if user.last_name else ''
            return f"{user.first_name}{initiale}"
        return user.username

    def get_prestataire_nom(self, obj):
        return self.get_prestataire(obj)

    def get_client_nom(self, obj):
        return self.get_client(obj)

# ── Message ──────────────────────────────────────────────────────
class ExpediteurSerializer(serializers.ModelSerializer):
    """Identité minimale de l'expéditeur d'un message (pas d'email, de téléphone ni d'adresse)."""
    class Meta:
        model = Compte
        fields = ['id', 'username', 'first_name', 'last_name', 'photo_profil', 'type_compte']
        read_only_fields = fields


def apercu_message(msg):
    """Résumé d'un message cité (réponse) : auteur + début du texte ou type de média."""
    if msg is None:
        return None
    if msg.supprime:
        texte, genre = 'Message supprimé', 'supprime'
    elif msg.contenu:
        texte, genre = msg.contenu[:140], 'texte'
    elif msg.image:
        texte, genre = 'Photo', 'image'
    elif msg.audio:
        texte, genre = 'Message vocal', 'audio'
    else:
        texte, genre = '', 'texte'
    auteur = msg.sender.first_name or msg.sender.username
    return {'id': msg.id, 'sender_id': msg.sender_id, 'sender_nom': auteur, 'apercu': texte, 'type': genre}


class MessageSerializer(serializers.ModelSerializer):
    sender = ExpediteurSerializer(read_only=True)
    message = serializers.CharField(source='contenu', read_only=True)
    image_url = serializers.SerializerMethodField()
    audio_url = serializers.SerializerMethodField()
    reponse_a = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = ['id', 'reservation', 'sender', 'contenu', 'message', 'image', 'image_url', 'audio', 'audio_url',
                  'date_envoi', 'lu', 'reply_to', 'reponse_a', 'supprime']
        read_only_fields = ['id', 'date_envoi', 'supprime']

    def get_reponse_a(self, obj):
        return apercu_message(obj.reply_to) if obj.reply_to_id else None

    def get_image_url(self, obj):
        return url_absolue(obj.image, self.context.get('request'))

    def get_audio_url(self, obj):
        return url_absolue(obj.audio, self.context.get('request'))

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        if instance.supprime:
            # Contenu et médias effacés pour tout le monde
            ret.update({'contenu': '', 'message': '', 'image': None, 'image_url': None, 'audio': None, 'audio_url': None})
            return ret
        # Statut transmis par la vue : la réservation n'est pas relue pour chaque message
        statut = self.context.get('statut_reservation') or instance.reservation.statut
        if statut not in STATUTS_COORDONNEES_VISIBLES and not _est_admin(self.context):
            for champ in ('contenu', 'message'):
                if ret.get(champ):
                    ret[champ] = masquer_coordonnees(ret[champ])
        return ret


# ── Notification ─────────────────────────────────────────────────
class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'type', 'message', 'lue', 'created_at']
        read_only_fields = ['id', 'created_at']


# ── Specialized Lighter Serializers for Reservations ───────────────
class PrestataireReservationSerializer(serializers.ModelSerializer):
    user = CompteSerializer(read_only=True)
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = Prestataire
        fields = ['id', 'user', 'specialite', 'photo_url', 'adresse', 'type_abonnement']

    def get_photo_url(self, obj):
        return url_absolue(obj.photo, self.context.get('request'))

class ServiceReservationSerializer(serializers.ModelSerializer):
    prestataire = PrestataireReservationSerializer(read_only=True)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Service
        fields = ['id', 'nom', 'image_url', 'prestataire']

    def get_image_url(self, obj):
        return url_absolue(obj.image, self.context.get('request'))


# ── Reservation ─────────────────────────────────────────────────
class ReservationSerializer(serializers.ModelSerializer):
    service    = ServiceReservationSerializer(read_only=True)
    service_id = serializers.PrimaryKeyRelatedField(
        queryset=Service.objects.all(), source='service', write_only=True
    )
    client     = ClientSerializer(read_only=True)
    paiement_id = serializers.SerializerMethodField()
    evaluation_id = serializers.SerializerMethodField()
    prestataire_latitude = serializers.SerializerMethodField()
    prestataire_longitude = serializers.SerializerMethodField()
    prestataire_adresse = serializers.SerializerMethodField()
    photo_1_url = serializers.SerializerMethodField()
    photo_2_url = serializers.SerializerMethodField()
    photo_3_url = serializers.SerializerMethodField()
    photo_4_url = serializers.SerializerMethodField()
    photo_5_url = serializers.SerializerMethodField()
    video_url   = serializers.SerializerMethodField()
    audio_url   = serializers.SerializerMethodField()

    paiement_details = PaiementSerializer(source='paiement', read_only=True)
    reference = serializers.SerializerMethodField()

    class Meta:
        model = Reservation
        fields = ['id', 'reference', 'date_res', 'date_debut', 'lieu', 'latitude', 'longitude', 'latitude_live', 'longitude_live', 'notes', 'statut', 'type_demande', 'client_se_deplace', 'montant', 'confirmation', 'prix_fixe',
                  'moyen_paiement',
                  'service', 'service_id', 'client', 'paiement_id', 'paiement_details', 'evaluation_id',
                  'litige_motif', 'litige_description', 'litige_auteur', 'date_litige',
                  'prestataire_latitude', 'prestataire_longitude', 'prestataire_adresse',
                  'photo_1_url', 'photo_2_url', 'photo_3_url', 'photo_4_url', 'photo_5_url',
                  'video_url', 'audio_url', 'montant_declare_client', 'ecart_prix_signale']
        # Statut, montant et champs financiers / litige ne changent que via les
        # actions dédiées (confirmer, fixer_prix, paiement, litige…).
        read_only_fields = ['id', 'date_res', 'confirmation', 'statut', 'montant', 'prix_fixe',
                            'litige_motif', 'litige_description', 'litige_auteur', 'date_litige',
                            'latitude_live', 'longitude_live', 'montant_declare_client', 'ecart_prix_signale']

    def get_reference(self, obj):
        return reference('RES', obj.pk)

    # Données personnelles de l'autre partie : identité publique uniquement ; le
    # téléphone n'apparaît qu'une fois la réservation confirmée (payée). Jamais
    # d'email, d'adresse ni d'indicateurs techniques (is_staff, is_active…).
    CHAMPS_PUBLICS_COMPTE = ('id', 'username', 'first_name', 'last_name', 'photo_profil', 'type_compte')
    STATUTS_CONTACT = ('confirmee', 'en_cours', 'terminee', 'en_litige')

    def _filtrer_personnes(self, instance, data):
        request = self.context.get('request')
        if request and request.user.is_staff:
            return data
        moi = getattr(request, 'user', None)
        contact = instance.statut in self.STATUTS_CONTACT

        def filtrer(compte):
            if not isinstance(compte, dict):
                return compte
            public = {k: compte[k] for k in self.CHAMPS_PUBLICS_COMPTE if k in compte}
            if moi is not None and compte.get('id') == moi.id:
                return compte  # ses propres données
            if contact and 'telephone' in compte:
                public['telephone'] = compte['telephone']
            return public

        if isinstance(data.get('client'), dict):
            data['client']['user'] = filtrer(data['client'].get('user'))
        prestataire = (data.get('service') or {}).get('prestataire')
        if isinstance(prestataire, dict):
            prestataire['user'] = filtrer(prestataire.get('user'))
            if not contact:
                prestataire.pop('adresse', None)
        return data

    def get_paiement_id(self, obj):
        return obj.paiement_id  # identifiant direct : le paiement n'est pas relu

    def get_evaluation_id(self, obj):
        return obj.evaluation_id  # (avant : une requête par réservation pour lire l'évaluation)

    def _get_active_atelier(self, obj):
        prestataire = obj.service.prestataire
        if not hasattr(prestataire, '_active_atelier'):
            if hasattr(prestataire, 'ateliers_actifs'):  # préchargé (requetes.reservations_detaillees)
                prestataire._active_atelier = prestataire.ateliers_actifs[0] if prestataire.ateliers_actifs else None
            else:
                prestataire._active_atelier = prestataire.ateliers.filter(est_actif=True).first()
        return prestataire._active_atelier

    def get_prestataire_latitude(self, obj):
        atelier = self._get_active_atelier(obj)
        if atelier:
            return float(atelier.latitude)
        return 6.125580

    def get_prestataire_longitude(self, obj):
        atelier = self._get_active_atelier(obj)
        if atelier:
            return float(atelier.longitude)
        return 1.232456

    def get_prestataire_adresse(self, obj):
        atelier = self._get_active_atelier(obj)
        if atelier:
            return atelier.adresse
        return obj.service.prestataire.adresse or "Atelier du prestataire"

    def _build_url(self, field):
        return url_absolue(field, self.context.get('request'))

    def get_photo_1_url(self, obj): return self._build_url(obj.photo_1)
    def get_photo_2_url(self, obj): return self._build_url(obj.photo_2)
    def get_photo_3_url(self, obj): return self._build_url(obj.photo_3)
    def get_photo_4_url(self, obj): return self._build_url(obj.photo_4)
    def get_photo_5_url(self, obj): return self._build_url(obj.photo_5)
    def get_video_url(self, obj):   return self._build_url(obj.video)
    def get_audio_url(self, obj):   return self._build_url(obj.audio)

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        if instance.statut not in STATUTS_COORDONNEES_VISIBLES and not _est_admin(self.context) and ret.get('notes'):
            ret['notes'] = masquer_coordonnees(ret['notes'])
        return self._filtrer_personnes(instance, ret)


# ── Atelier ──────────────────────────────────────────────────────
class AtelierSerializer(serializers.ModelSerializer):
    prestataire = PublicPrestataireSerializer(read_only=True)

    class Meta:
        model = Atelier
        fields = ['id', 'nom', 'adresse', 'latitude', 'longitude',
                  'telephone', 'description', 'est_actif',
                  'date_creation', 'prestataire']
        read_only_fields = ['id', 'date_creation', 'prestataire']
        list_serializer_class = liste_avec_stats('prestataire')


# ── Paiement Admin (avec infos réservation) ─────────────────────
class PaiementAdminSerializer(serializers.ModelSerializer):
    service_nom = serializers.SerializerMethodField()
    client_nom = serializers.SerializerMethodField()
    prestataire_nom = serializers.SerializerMethodField()

    class Meta:
        model = Paiement
        fields = [
            'id', 'methode', 'montant_total', 'montant_prestataire',
            'montant_frais', 'numero_client', 'numero_prestataire',
            'numero_admin', 'transaction_ref', 'ussd_prestataire',
            'ussd_admin', 'statut', 'date_paiement', 'telephone',
            'tx_reference_paygate', 'service_nom', 'client_nom', 'prestataire_nom',
        ]

    def get_service_nom(self, obj):
        if obj.type_abonnement_vise:
            return f"Abonnement {obj.type_abonnement_vise.upper()}"
        return obj.reservation.service.nom if obj.reservation_id else None

    def get_client_nom(self, obj):
        # (Supprimé : une branche « drive » filtrait Client.telephone, champ inexistant :
        # l'erreur était avalée et coûtait une requête par paiement.)
        if obj.reservation_id:
            user = obj.reservation.client.user
            return user.get_full_name() or user.username
        return None

    def get_prestataire_nom(self, obj):
        if obj.prestataire_id:
            user = obj.prestataire.user
        elif obj.compte_id:
            user = obj.compte
        elif obj.reservation_id:
            user = obj.reservation.service.prestataire.user
        else:
            return None
        return user.get_full_name() or user.username


# ── Prestataire Analytics ────────────────────────────────────────
class PrestataireStatsSerializer(serializers.Serializer):
    total_revenue = serializers.FloatField()
    total_reservations = serializers.IntegerField()
    acceptance_rate = serializers.FloatField()
    avg_note = serializers.FloatField(allow_null=True)
    nb_notes = serializers.IntegerField()
    services_count = serializers.IntegerField()
    ateliers_count = serializers.IntegerField()
    category_avg_revenue = serializers.FloatField()
    revenue_monthly = serializers.ListField(child=serializers.FloatField())
    monthly_labels = serializers.ListField(child=serializers.CharField())
    top_services = serializers.ListField(child=serializers.DictField())
    solde = serializers.FloatField()
    statut_activite = serializers.CharField()
    portfolio = PrestatairePortfolioSerializer(many=True, required=False)
    type_abonnement = serializers.CharField(required=False, default='gratuit')
    date_expiration_abonnement = serializers.DateTimeField(allow_null=True, required=False)
    abonnement_paye_type = serializers.CharField(required=False, default='gratuit')
    abonnement_paye_expiration = serializers.DateTimeField(allow_null=True, required=False)
    abonnements_payes = serializers.DictField(child=serializers.DateTimeField(), required=False, default=dict)
    statut_verification = serializers.CharField(required=False, default='non_verifie')


class SignalementSerializer(serializers.ModelSerializer):
    client_username = serializers.CharField(source='client.user.username', read_only=True)
    prestataire_username = serializers.CharField(source='prestataire.user.username', read_only=True)
    prestataire_nom = serializers.SerializerMethodField()
    
    class Meta:
        model = Signalement
        fields = ['id', 'client', 'client_username', 'prestataire', 'prestataire_username', 'prestataire_nom', 'motif', 'justification', 'created_at']
        read_only_fields = ['client']

    def get_prestataire_nom(self, obj):
        user = obj.prestataire.user
        return user.get_full_name() or user.username


class SignalementContenuSerializer(serializers.ModelSerializer):
    type_label = serializers.CharField(source='get_type_display', read_only=True)
    auteur_nom = serializers.CharField(source='auteur.username', read_only=True)
    vise_nom = serializers.CharField(source='vise.username', read_only=True, default=None)

    class Meta:
        model = SignalementContenu
        fields = ['id', 'type', 'type_label', 'reference', 'auteur_nom', 'vise', 'vise_nom', 'extrait', 'motif',
                  'details', 'traite', 'created_at']
        read_only_fields = fields


class BlocageSerializer(serializers.ModelSerializer):
    compte = ExpediteurSerializer(source='bloque', read_only=True)

    class Meta:
        model = Blocage
        fields = ['compte', 'created_at']


class FavoriSerializer(serializers.ModelSerializer):
    prestataire_details = PublicPrestataireSerializer(source='prestataire', read_only=True)
    
    class Meta:
        model = Favori
        fields = ['id', 'client', 'prestataire', 'prestataire_details', 'created_at']
        read_only_fields = ['client']
        list_serializer_class = liste_avec_stats('prestataire')
