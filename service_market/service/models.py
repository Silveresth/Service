from django.db import models
from .stockage import NomAleatoire, stockage_documents
from django.contrib.auth.models import AbstractUser
from cloudinary_storage.storage import VideoMediaCloudinaryStorage, RawMediaCloudinaryStorage

class Compte(AbstractUser):
    # Email unique (connexion Google et récupération de compte par email).
    # null=True : plusieurs NULL sont permis par la contrainte d'unicité, pas plusieurs ''.
    email = models.EmailField('email address', unique=True, null=True, blank=True)

    telephone = models.CharField(max_length=20)
    adresse = models.TextField()
    photo_profil = models.ImageField(upload_to='profiles/', blank=True, null=True)
    
    CHOIX_TYPE = (
        ('client', 'Client'),
        ('prestataire', 'Prestataire'),
    )
    type_compte = models.CharField(max_length=20, choices=CHOIX_TYPE)
    # Numéro confirmé par un code reçu par SMS (remis à False si le numéro change)
    telephone_verifie = models.BooleanField(default=False)
    # Identifiant stable « Se connecter avec Apple » (l'email relais d'Apple peut changer)
    apple_id = models.CharField(max_length=255, unique=True, null=True, blank=True)

    # ── Activités qui rapportent (artisan, boutique, livreur) : un seul portefeuille et une
    #    seule formule par personne, quel que soit le mode (client / prestataire). Voir offres.py.
    FORMULES = (('gratuit', 'Essentiel'), ('pro', 'Pro'), ('entreprise', 'Entreprise'))
    solde = models.DecimalField(max_digits=12, decimal_places=2, default=0,
                                help_text="Portefeuille (FCFA) : gains Mobile Money moins commissions des ventes en espèces")
    formule = models.CharField(max_length=12, choices=FORMULES, default='gratuit')
    formule_expiration = models.DateTimeField(null=True, blank=True)

    # Entreprise (gros travaux) : identité légale contrôlée par un administrateur
    STATUTS_ENTREPRISE = (('aucun', 'Pas une entreprise'), ('en_cours', 'Dossier en cours'),
                          ('verifiee', 'Entreprise vérifiée'), ('rejetee', 'Dossier refusé'))
    entreprise_statut = models.CharField(max_length=10, choices=STATUTS_ENTREPRISE, default='aucun')
    raison_sociale = models.CharField(max_length=150, blank=True, default='')
    rccm = models.CharField(max_length=40, blank=True, default='', help_text='N° RCCM (registre du commerce)')
    nif = models.CharField(max_length=30, blank=True, default='', help_text="N° d'identification fiscale (OTR)")
    document_rccm = models.ImageField(storage=stockage_documents, upload_to=NomAleatoire('kyc/entreprises'), blank=True, null=True)
    motif_rejet_entreprise = models.CharField(max_length=255, blank=True, default='')

    @classmethod
    def from_db(cls, db, field_names, values):
        # Valeurs d'origine mémorisées au chargement : save() sait ce qui a changé
        # sans relire la ligne en base (une requête de moins à chaque enregistrement).
        instance = super().from_db(db, field_names, values)
        instance._valeurs_initiales = {
            champ: getattr(instance, champ)
            for champ in ('telephone', 'type_compte', 'is_staff') if champ in field_names
        }
        return instance

    def valeur_initiale(self, champ):
        """Valeur du champ au chargement depuis la base (None si inconnue)."""
        return getattr(self, '_valeurs_initiales', {}).get(champ)

    def save(self, *args, **kwargs):
        update_fields = kwargs.get('update_fields')
        if self.pk and (update_fields is None or 'telephone' in update_fields):
            initiales = getattr(self, '_valeurs_initiales', {})
            if 'telephone' in initiales:
                ancien = initiales['telephone']
            else:
                ancien = Compte.objects.filter(pk=self.pk).values_list('telephone', flat=True).first()
            if ancien is not None and ancien != self.telephone:
                # Nouveau numéro : il doit être vérifié à nouveau
                self.telephone_verifie = False
                if update_fields is not None:
                    kwargs['update_fields'] = list(update_fields) + ['telephone_verifie']
        super().save(*args, **kwargs)
        enregistres = kwargs.get('update_fields')
        initiales = getattr(self, '_valeurs_initiales', {})
        for champ in ('telephone', 'type_compte', 'is_staff'):
            if enregistres is None or champ in enregistres:
                initiales[champ] = getattr(self, champ)
        self._valeurs_initiales = initiales

    def __str__(self):
        return self.username


class Client(models.Model):
    user = models.OneToOneField(Compte, on_delete=models.CASCADE, related_name='client_profile')
    # Programme de fidélité (clients uniquement) : points dépensés en récompenses.
    # Les points gagnés sont recalculés à partir de l'activité réelle (service/fidelite.py).
    points_utilises = models.PositiveIntegerField(default=0)
    # Bons de livraison gagnés avec les points (FCFA), déduits de la prochaine course / livraison
    credit_livraison = models.PositiveIntegerField(default=0)

    def __str__(self):
        return f"Client: {self.user.username}"

class Prestataire(models.Model):
    user = models.OneToOneField(Compte, on_delete=models.CASCADE, related_name='prestataire_profile')
    specialite = models.CharField(max_length=100)
    numero_flooz = models.CharField(max_length=15, blank=True, default='', help_text="Numéro Flooz (ex: 97430290)")
    numero_mix = models.CharField(max_length=15, blank=True, default='', help_text="Numéro Mix by Yas (ex: 93354922)")
    photo = models.ImageField(upload_to='prestataires/', blank=True, null=True, help_text="Photo de profil du prestataire")
    code_promo_utilise = models.BooleanField(default=False, help_text="Indique si le code promo de fidélité à usage unique a été utilisé")
    STATUT_ACTIVITE_CHOICES = (
        ('disponible', 'Disponible'),
        ('occupe', 'Occupé / En intervention'),
        ('hors_ligne', 'Hors ligne'),
    )
    statut_activite = models.CharField(
        max_length=20, 
        choices=STATUT_ACTIVITE_CHOICES, 
        default='disponible',
        help_text="Statut d'activité en temps réel"
    )
    
    # Portefeuille et formule appartiennent au compte (Compte.solde / formule) : une même
    # personne peut aussi tenir une boutique ou livrer. Noms conservés pour l'API.
    @property
    def solde(self):
        return self.user.solde

    @property
    def type_abonnement(self):
        return self.user.formule

    @property
    def date_expiration_abonnement(self):
        return self.user.formule_expiration

    @property
    def abonnement_paye_type(self):
        return self.user.formule

    @property
    def abonnement_paye_expiration(self):
        return self.user.formule_expiration

    # Workshop / Profile fields for Mobile App compatibility
    type_lieu = models.CharField(max_length=50, default='Atelier')
    nom_atelier = models.CharField(max_length=200, blank=True, default='')
    ville = models.CharField(max_length=100, blank=True, default='Lomé')
    jours_travail = models.JSONField(default=list, blank=True)
    moyen_transport = models.CharField(max_length=100, blank=True, default='Moto')
    annees_experience = models.IntegerField(default=0, null=True, blank=True)
    
    adresse = models.TextField(blank=True, default='', help_text="Adresse de l'atelier")
    
    STATUT_VERIF_CHOICES = (
        ('non_verifie', 'Non vérifié'),
        ('en_cours', 'En cours de vérification'),
        ('verifie', 'Vérifié'),
        ('rejete', 'Rejeté'),
    )
    statut_verification = models.CharField(
        max_length=20,
        choices=STATUT_VERIF_CHOICES,
        default='non_verifie',
        help_text="Statut de vérification de l'identité / KYC"
    )
    document_identite = models.ImageField(
        storage=stockage_documents, upload_to=NomAleatoire('kyc/identite'),
        blank=True,
        null=True,
        help_text="Pièce d'identité — RECTO (CNI, Passeport, etc.)"
    )
    document_identite_verso = models.ImageField(
        storage=stockage_documents, upload_to=NomAleatoire('kyc/identite'),
        blank=True,
        null=True,
        help_text="Pièce d'identité — VERSO"
    )
    motif_rejet_kyc = models.CharField(max_length=255, blank=True, default='',
                                       help_text="Motif du dernier refus du dossier (affiché au prestataire)")
    # Selfie « vivant » : pris avec la caméra avant, en faisant le geste imposé par le serveur
    selfie = models.ImageField(storage=stockage_documents, upload_to=NomAleatoire('kyc/selfies'), blank=True, null=True)
    selfie_defi = models.CharField(max_length=200, blank=True, default='', help_text="Geste demandé lors du selfie")
    photo_atelier = models.ImageField(storage=stockage_documents, upload_to=NomAleatoire('kyc/ateliers'), blank=True, null=True,
                                      help_text="Photo de l'atelier ou des outils (facultatif)")
    document_certification = models.ImageField(
        storage=stockage_documents, upload_to=NomAleatoire('kyc/certifs'),
        blank=True,
        null=True,
        help_text="Diplômes, certifications ou attestation d'atelier"
    )

    def __str__(self):
        return f"Prestataire: {self.user.username}"


class DemandeRetrait(models.Model):
    STATUT_CHOICES = (
        ('en_attente', 'En attente'),
        ('validee', 'Validée'),
        ('rejetee', 'Rejetée'),
    )
    METHODE_CHOICES = (
        ('flooz', 'Flooz'),
        ('tmoney', 'T-Money / Mix'),
    )

    prestataire = models.ForeignKey(Prestataire, on_delete=models.CASCADE, related_name='demandes_retrait')
    montant = models.DecimalField(max_digits=12, decimal_places=2)
    methode = models.CharField(max_length=20, choices=METHODE_CHOICES)
    numero_paiement = models.CharField(max_length=20, help_text="Numéro sur lequel recevoir l'argent")
    statut = models.CharField(max_length=20, choices=STATUT_CHOICES, default='en_attente')
    date_demande = models.DateTimeField(auto_now_add=True)
    date_validation = models.DateTimeField(null=True, blank=True)
    notes_admin = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-date_demande']

    def __str__(self):
        return f"Retrait {self.montant} FCFA - {self.prestataire.user.username} ({self.statut})"

    def get_phone_for_method(self, method):
        if self.numero_paiement:
            return self.numero_paiement
        if self.prestataire:
            if method == 'flooz':
                return self.prestataire.numero_flooz
            elif method == 'tmoney':
                return self.prestataire.numero_mix
        return None


class Administrateur(models.Model):
    user = models.OneToOneField(Compte, on_delete=models.CASCADE, related_name='admin_profile')
    
    niveau_acces = models.CharField(max_length=50, default="SuperAdmin")
    solde = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text="Frais de commission accumulés par l'admin")

    def __str__(self):
        return f"Admin: {self.user.username}"

class Categorie(models.Model):
    nom = models.CharField(max_length=100)
    icone = models.CharField(max_length=50, help_text="Nom de l'icône Bootstrap (ex: bi-lightbulb)")

    class Meta:
        ordering = ['id']
        # Une même catégorie ne peut exister deux fois (quelle que soit la casse)
        constraints = [models.UniqueConstraint(models.functions.Lower('nom'), name='categorie_nom_unique')]

    def __str__(self):
        return self.nom

class Service(models.Model):
    prestataire = models.ForeignKey(Prestataire, on_delete=models.CASCADE, related_name='services')
    nom = models.CharField(max_length=200)
    categorie = models.ForeignKey(Categorie, on_delete=models.SET_NULL, null=True, related_name='services')
    description = models.TextField()
    prix = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, default=0)
    disponibilite = models.BooleanField(default=True)
    image = models.ImageField(upload_to='services/', blank=True, null=True, help_text="Image du service")
    model_3d = models.FileField(upload_to='models_3d/', blank=True, null=True, help_text="Modèle 3D glTF pour AR Preview (optionnel)")
    
    class Meta:
        ordering = ['-id']
    
    def __str__(self):
        return self.nom


class Atelier(models.Model):
    prestataire = models.ForeignKey(Prestataire, on_delete=models.CASCADE, related_name='ateliers')
    nom = models.CharField(max_length=200, help_text="Nom de l'atelier")
    adresse = models.TextField(help_text="Adresse complète de l'atelier")
    latitude = models.DecimalField(max_digits=9, decimal_places=6, help_text="Latitude (ex: 6.125580)")
    longitude = models.DecimalField(max_digits=9, decimal_places=6, help_text="Longitude (ex: 1.232456)")
    telephone = models.CharField(max_length=15, help_text="Numéro de téléphone de l'atelier")
    description = models.TextField(blank=True, help_text="Description supplémentaire")
    est_actif = models.BooleanField(default=True, help_text="L'atelier est-il actif?")
    date_creation = models.DateTimeField(auto_now_add=True)
    date_modification = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date_creation']
        verbose_name = "Atelier"
        verbose_name_plural = "Ateliers"

    def __str__(self):
        return f"{self.nom} - {self.prestataire.user.username}"

    def get_coordinates(self):
        """Retourne les coordonnées sous forme de tuple (lat, lng)"""
        return (float(self.latitude), float(self.longitude))


class Paiement(models.Model):
    METHODE_CHOICES = (
        ('flooz', 'Flooz (*155#)'),
        ('tmoney', 'Mix by Yas (*145#)'),
    )

    reservation = models.ForeignKey(
        'Reservation', 
        on_delete=models.CASCADE, 
        related_name='paiement_set_associes',
        verbose_name="Réservation liée",
        null=True,
        blank=True
    )

    prestataire = models.ForeignKey(
        'Prestataire',
        on_delete=models.CASCADE,
        related_name='paiements_abonnement',
        verbose_name="Prestataire payeur",
        null=True,
        blank=True
    )

    client = models.ForeignKey(
        'Client',
        on_delete=models.CASCADE,
        related_name='paiements_abonnement',
        verbose_name="Client payeur",
        null=True,
        blank=True
    )

    # Formule ou recharge du portefeuille : le compte qui paie (artisan, boutique, livreur)
    compte = models.ForeignKey(
        Compte, on_delete=models.CASCADE, related_name='paiements_compte', null=True, blank=True
    )
    # Formule Pro : 'mois' ou 'semaine'
    duree = models.CharField(max_length=10, blank=True, default='')

    type_abonnement_vise = models.CharField(
        max_length=50,
        verbose_name="Type d'abonnement visé",
        null=True,
        blank=True
    )

    montant_total = models.DecimalField(
        max_digits=10, 
        decimal_places=2, 
        default=0, 
        help_text="Montant total payé par client (FCFA)"
    )
    montant_prestataire = models.DecimalField(
        max_digits=10, 
        decimal_places=2, 
        default=0, 
        help_text="Montant net pour prestataire (FCFA)"
    )
    montant_frais = models.DecimalField(
        max_digits=10, 
        decimal_places=2, 
        default=0, 
        help_text="Frais admin (3%) (FCFA)"
    )

    methode = models.CharField(max_length=50, choices=METHODE_CHOICES, default='flooz')
    numero_client = models.CharField(max_length=15, default='', help_text="Numéro payeur")
    numero_prestataire = models.CharField(max_length=15, default='', help_text="Numéro prestataire")
    numero_admin = models.CharField(max_length=15, default='', help_text="Numéro admin frais")
    
    transaction_ref = models.CharField(max_length=20, blank=True, default='', help_text="Référence paiement")
    ussd_prestataire = models.CharField(max_length=100, blank=True, default='', help_text="Commande USSD prestataire")
    ussd_admin = models.CharField(max_length=100, blank=True, default='', help_text="Commande USSD admin")
    
    date_paiement = models.DateTimeField(null=True, blank=True, auto_now_add=True)
    telephone = models.CharField(max_length=20, blank=True, default='')
    # Récompense de fidélité utilisée pour ce paiement (points décomptés à la confirmation)
    recompense = models.CharField(max_length=30, blank=True, default='')
    tx_reference_paygate = models.CharField(max_length=100, blank=True, default='')
    
    statut = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'En attente'), 
            ('confirme', 'Confirmé'), 
            ('echoue', 'Échoué'),
            # Argent reçu à rendre (litige perdu par l'artisan, réservation annulée avant la confirmation)
            ('a_rembourser', 'À rembourser'),
            ('rembourse', 'Remboursé'),
        ],
        default='pending'
    )
    # Remboursement effectué par l'administrateur (référence de l'opération Mobile Money)
    date_remboursement = models.DateTimeField(null=True, blank=True)
    reference_remboursement = models.CharField(max_length=60, blank=True, default='')
    fonds_liberes = models.BooleanField(default=False, help_text="Les fonds ont-ils été libérés au prestataire ?")

    class Meta:
        verbose_name = "Paiement"
        verbose_name_plural = "Paiements"
        # Recherche par identifiant PayGate (callback / suivi) sans parcourir toute la table
        indexes = [models.Index(fields=['transaction_ref']), models.Index(fields=['statut'])]

    def __str__(self):
        return f"Paiement {self.id} (Resa #{self.reservation_id})"

class Evaluation(models.Model):
    note = models.IntegerField()
    commentaire = models.TextField()
    date_eval = models.DateTimeField(auto_now_add=True)


class Reservation(models.Model):
    STATUT_CHOICES = (
        ('en_attente', 'En attente de confirmation du prestataire'),
        ('en_attente_paiement', 'En attente de paiement final'),
        ('confirmee', 'Confirmée'),
        ('en_cours', 'En cours'),
        ('annulee', 'Annulée'),
        ('terminee', 'Terminée'),
        ('refusee', 'Refusée'),
        ('en_litige', 'En litige / Dispute'),
    )

    date_res = models.DateTimeField(auto_now_add=True)
    date_debut = models.DateTimeField(null=True, blank=True, help_text="Date et heure de début de l'intervention")
    lieu = models.CharField(max_length=300, blank=True, default='', help_text="Lieu précis de l'intervention")
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True, help_text="Latitude du lieu d'intervention")
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True, help_text="Longitude du lieu d'intervention")
    latitude_live = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True, help_text="Latitude en temps réel de la personne en mouvement")
    longitude_live = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True, help_text="Longitude en temps réel de la personne en mouvement")
    notes = models.TextField(blank=True, default='', help_text="Notes supplémentaires du client")
    statut = models.CharField(max_length=25, choices=STATUT_CHOICES, default='en_attente')
    type_demande = models.CharField(max_length=20, default='planifiee', help_text="Type de demande (urgente / planifiee / programmee)")
    client_se_deplace = models.BooleanField(default=False, help_text="Le client se deplace-t-il chez le prestataire?")
    montant = models.DecimalField(max_digits=10, decimal_places=2)
    confirmation = models.BooleanField(default=False)
    prix_fixe = models.BooleanField(default=False, help_text="Le prestataire a-t-il déjà fixé le prix final?")
    code_promo_applique = models.BooleanField(default=False, help_text="Le code promo de fidélité a-t-il été appliqué sur cette réservation ?")
    # Paiement en espèces : montant confirmé par le client (contrôle du prix déclaré par le prestataire)
    montant_declare_client = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    ecart_prix_signale = models.BooleanField(default=False, help_text="Montant payé déclaré par le client supérieur au prix fixé")
    
    litige_motif = models.CharField(max_length=255, blank=True, default='', help_text="Motif du litige")
    litige_description = models.TextField(blank=True, default='', help_text="Description du litige")
    litige_auteur = models.CharField(max_length=20, blank=True, default='', help_text="Qui a déclaré le litige (client/prestataire)")
    date_litige = models.DateTimeField(null=True, blank=True)
    
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='reservations')
    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name='reservations')
    paiement = models.OneToOneField(Paiement, on_delete=models.SET_NULL, null=True, blank=True, related_name='reservation_liee')
    evaluation = models.ForeignKey(Evaluation, on_delete=models.SET_NULL, null=True, blank=True, related_name='reservation')
    moyen_paiement = models.CharField(max_length=50, blank=True, default='Mobile Money')

    # Fichiers médias joints à la réservation
    photo_1 = models.ImageField(upload_to='reservations/photos/', blank=True, null=True)
    photo_2 = models.ImageField(upload_to='reservations/photos/', blank=True, null=True)
    photo_3 = models.ImageField(upload_to='reservations/photos/', blank=True, null=True)
    photo_4 = models.ImageField(upload_to='reservations/photos/', blank=True, null=True)
    photo_5 = models.ImageField(upload_to='reservations/photos/', blank=True, null=True)
    video = models.FileField(upload_to='reservations/videos/', storage=VideoMediaCloudinaryStorage(), blank=True, null=True)
    audio = models.FileField(upload_to='reservations/audios/', storage=VideoMediaCloudinaryStorage(), blank=True, null=True)


    class Meta:
        ordering = ['-date_res']
        indexes = [models.Index(fields=['statut']), models.Index(fields=['service', 'statut'])]

    def __str__(self):
        return f"Réservation {self.id} - {self.service.nom}"


class Message(models.Model):
    reservation = models.ForeignKey(Reservation, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(Compte, on_delete=models.CASCADE, related_name='messages_envoyes')
    contenu = models.TextField(blank=True, default='')
    image = models.FileField(upload_to='chat_images/', blank=True, null=True)
    audio = models.FileField(upload_to='chat_audios/', storage=VideoMediaCloudinaryStorage(), blank=True, null=True, help_text="Note vocale (optionnel)")
    date_envoi = models.DateTimeField(auto_now_add=True)
    lu = models.BooleanField(default=False)
    # Réponse à un message précis (citation), comme sur WhatsApp
    reply_to = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='reponses')
    # « Supprimé pour tout le monde » : le contenu est effacé, la bulle reste
    supprime = models.BooleanField(default=False)

    class Meta:
        ordering = ['date_envoi']

    def __str__(self):
        return f"Message {self.id} - {self.sender.username}"


class Notification(models.Model):
    TYPE_CHOICES = (
        ('reservation', 'Réservation'),
        ('chat', 'Chat'),
        ('paiement', 'Paiement'),
        ('systeme', 'Système'),
    )

    user = models.ForeignKey(Compte, on_delete=models.CASCADE, related_name='notifications')
    type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='systeme')
    message = models.TextField()
    lue = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['user', 'lue'])]  # badge « non lues »

    def __str__(self):
        return f"Notif {self.id} - {self.user.username}"


class ServiceImage(models.Model):
    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name='images', verbose_name="Service lié")
    image = models.ImageField(upload_to='services/gallery/', verbose_name="Photo additionnelle")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Image de service"
        verbose_name_plural = "Images de services"

    def __str__(self):
        return f"Image #{self.id} pour {self.service.nom}"


class PrestatairePortfolio(models.Model):
    prestataire = models.ForeignKey(Prestataire, on_delete=models.CASCADE, related_name='portfolio', verbose_name="Prestataire lié")
    image = models.ImageField(upload_to='prestataires/portfolio/', verbose_name="Photo de réalisation")
    description = models.CharField(max_length=200, blank=True, help_text="Ex: Rénovation salon de coiffure")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Réalisation du portfolio"
        verbose_name_plural = "Portfolio du prestataire"

    def __str__(self):
        return f"Portfolio #{self.id} de {self.prestataire.user.username}"


class Signalement(models.Model):
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='signalements')
    prestataire = models.ForeignKey(Prestataire, on_delete=models.CASCADE, related_name='signalements')
    motif = models.CharField(max_length=255)
    justification = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Signalement #{self.id} de {self.client.user.username} contre {self.prestataire.user.username}"


class SignalementContenu(models.Model):
    """Contenu signalé à l'administration. Le texte est copié : il reste lisible s'il est supprimé ensuite."""
    TYPES = (('message', 'Message'), ('utilisateur', 'Utilisateur'), ('avis', 'Avis'),
             ('boutique', 'Boutique'), ('assistant', "Réponse de l'assistant"))
    auteur = models.ForeignKey(Compte, on_delete=models.CASCADE, related_name='signalements_envoyes')
    vise = models.ForeignKey(Compte, on_delete=models.SET_NULL, null=True, blank=True, related_name='signalements_recus')
    type = models.CharField(max_length=12, choices=TYPES)
    reference = models.PositiveBigIntegerField(null=True, blank=True, help_text="Identifiant du contenu signalé")
    extrait = models.TextField(blank=True, default='')
    motif = models.CharField(max_length=100)
    details = models.TextField(blank=True, default='')
    traite = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['traite', '-created_at']
        verbose_name = 'Contenu signalé'
        verbose_name_plural = 'Contenus signalés'

    def __str__(self):
        return f"{self.get_type_display()} signalé #{self.pk}"


class Blocage(models.Model):
    """`auteur` a bloqué `bloque` : plus de messages, d'appels, de réservations ni de devis entre eux."""
    auteur = models.ForeignKey(Compte, on_delete=models.CASCADE, related_name='blocages')
    bloque = models.ForeignKey(Compte, on_delete=models.CASCADE, related_name='bloque_par')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [models.UniqueConstraint(fields=['auteur', 'bloque'], name='blocage_unique')]

    def __str__(self):
        return f"{self.auteur.username} a bloqué {self.bloque.username}"


class Favori(models.Model):
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='favoris')
    prestataire = models.ForeignKey(Prestataire, on_delete=models.CASCADE, related_name='favoris')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('client', 'prestataire')
        ordering = ['-created_at']

    def __str__(self):
        return f"Favori: {self.client.user.username} -> {self.prestataire.user.username}"


class FCMDevice(models.Model):
    user = models.ForeignKey(Compte, on_delete=models.CASCADE, related_name='fcm_devices')
    token = models.CharField(max_length=255, unique=True)
    device_type = models.CharField(max_length=50, blank=True, null=True) # android, ios, web
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Appareil FCM"
        verbose_name_plural = "Appareils FCM"

    def __str__(self):
        return f"{self.user.username} - {self.device_type} ({self.token[:12]}...)"


class CodeVerification(models.Model):
    """Code à usage unique (OTP) : vérification du téléphone ou confirmation
    d'un retrait. Seule l'empreinte HMAC du code est stockée."""
    OBJETS = (('telephone', 'Vérification du téléphone'), ('retrait', 'Confirmation de retrait'),
              ('reset', 'Réinitialisation du mot de passe'), ('suppression', 'Suppression du compte'))
    user = models.ForeignKey(Compte, on_delete=models.CASCADE, related_name='codes_verification')
    objet = models.CharField(max_length=20, choices=OBJETS)
    empreinte = models.CharField(max_length=64)
    expire_le = models.DateTimeField()
    tentatives = models.PositiveSmallIntegerField(default=0)
    utilise = models.BooleanField(default=False)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=['user', 'objet', 'utilise'])]
        verbose_name = "Code de vérification"
        verbose_name_plural = "Codes de vérification"


def expiration_devis():
    from datetime import timedelta
    from django.utils import timezone
    return timezone.now() + timedelta(days=3)


class DemandeDevis(models.Model):
    """Devis en photos : le client décrit son problème (photos, note vocale) ;
    les artisans de la catégorie proches proposent un prix ; le client choisit."""
    STATUTS = (('ouverte', 'Ouverte'), ('attribuee', 'Attribuée'), ('fermee', 'Fermée'), ('expiree', 'Expirée'))
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='demandes_devis')
    categorie = models.ForeignKey(Categorie, on_delete=models.PROTECT, related_name='demandes_devis')
    description = models.TextField(blank=True, default='')
    photo_1 = models.ImageField(upload_to='devis/photos/')
    photo_2 = models.ImageField(upload_to='devis/photos/', blank=True, null=True)
    photo_3 = models.ImageField(upload_to='devis/photos/', blank=True, null=True)
    audio = models.FileField(upload_to='devis/audios/', storage=VideoMediaCloudinaryStorage(), blank=True, null=True)
    lieu = models.CharField(max_length=300, blank=True, default='')
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    # Gros travaux (chantier, budget ≥ offres.SEUIL_GROS_TRAVAUX) : offres réservées aux formules Pro et Entreprise
    gros_travaux = models.BooleanField(default=False)
    statut = models.CharField(max_length=12, choices=STATUTS, default='ouverte')
    expire_le = models.DateTimeField(default=expiration_devis)
    reservation = models.OneToOneField(Reservation, on_delete=models.SET_NULL, null=True, blank=True, related_name='demande_devis')
    date_creation = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date_creation']
        indexes = [models.Index(fields=['categorie', 'statut'])]
        verbose_name = "Demande de devis"
        verbose_name_plural = "Demandes de devis"

    def __str__(self):
        return f"Devis {self.id} - {self.categorie}"


class OffreDevis(models.Model):
    STATUTS = (('proposee', 'Proposée'), ('acceptee', 'Acceptée'), ('refusee', 'Non retenue'))
    demande = models.ForeignKey(DemandeDevis, on_delete=models.CASCADE, related_name='offres')
    prestataire = models.ForeignKey(Prestataire, on_delete=models.CASCADE, related_name='offres_devis')
    montant = models.PositiveIntegerField(help_text="Prix proposé en FCFA")
    delai = models.CharField(max_length=80, blank=True, default='', help_text="Ex. : demain matin, sous 2 jours")
    message = models.TextField(blank=True, default='')
    statut = models.CharField(max_length=10, choices=STATUTS, default='proposee')
    date_creation = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['montant']
        constraints = [models.UniqueConstraint(fields=['demande', 'prestataire'], name='une_offre_par_artisan')]
        verbose_name = "Offre de devis"
        verbose_name_plural = "Offres de devis"


class Relance(models.Model):
    """Dernier envoi de chaque rappel automatique (profil incomplet, devenir livreur…)
    pour ne jamais envoyer deux fois le même rappel trop tôt."""
    user = models.ForeignKey(Compte, on_delete=models.CASCADE, related_name='relances')
    code = models.CharField(max_length=40)
    envoyee_le = models.DateTimeField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'code'], name='relance_unique_par_code')]
        indexes = [models.Index(fields=['user', 'envoyee_le'])]


class VersionAPK(models.Model):
    """Version de l'APK Android, uploadée sur Cloudinary.
    L'admin dépose le fichier .apk depuis l'interface Django ;
    l'endpoint public /api/download-apk/ redirige vers la dernière version."""
    version = models.CharField(max_length=20, unique=True, help_text="Ex : 1.0.0, 1.2.3")
    fichier = models.FileField(
        upload_to='apk/',
        storage=RawMediaCloudinaryStorage(),
        help_text="Fichier .apk (uploadé sur Cloudinary)"
    )
    notes = models.TextField(blank=True, default='', help_text="Notes de version (changelog)")
    telechargements = models.PositiveIntegerField(default=0, help_text="Nombre de téléchargements")
    actif = models.BooleanField(default=True, help_text="Version proposée au téléchargement")
    date_publication = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date_publication']
        verbose_name = "Version APK"
        verbose_name_plural = "Versions APK"

    def __str__(self):
        return f"ServiceMarket v{self.version} ({'actif' if self.actif else 'désactivé'})"
