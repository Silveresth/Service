from django.db import models
from django.contrib.auth.models import AbstractUser
from cloudinary_storage.storage import VideoMediaCloudinaryStorage, RawMediaCloudinaryStorage

class Compte(AbstractUser):
    # Email rendu unique : avant, deux comptes pouvaient avoir le même email,
    # ce qui posait problème pour la connexion Google (recherche par email)
    # et pour la récupération de compte en général.
    # null=True (et pas seulement blank=True) est important : avec une
    # contrainte unique, plusieurs valeurs NULL sont autorisées en base,
    # alors que plusieurs chaînes vides '' entreraient en collision.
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

    def save(self, *args, **kwargs):
        update_fields = kwargs.get('update_fields')
        if self.pk and (update_fields is None or 'telephone' in update_fields):
            ancien = Compte.objects.filter(pk=self.pk).values_list('telephone', flat=True).first()
            if ancien is not None and ancien != self.telephone:
                self.telephone_verifie = False
                if update_fields is not None:
                    kwargs['update_fields'] = list(update_fields) + ['telephone_verifie']
        super().save(*args, **kwargs)

    def __str__(self):
        return self.username


class Client(models.Model):
    user = models.OneToOneField(Compte, on_delete=models.CASCADE, related_name='client_profile')
    type_abonnement = models.CharField(
        max_length=20,
        choices=(('gratuit', 'Gratuit'), ('drive', 'Drive')),
        default='gratuit',
        help_text="Type d'abonnement / pack du client"
    )
    date_expiration_abonnement = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date d'expiration de l'abonnement du client"
    )
    
    def __str__(self):
        return f"Client: {self.user.username}"

class Prestataire(models.Model):
    user = models.OneToOneField(Compte, on_delete=models.CASCADE, related_name='prestataire_profile')
    specialite = models.CharField(max_length=100)
    numero_flooz = models.CharField(max_length=15, blank=True, default='', help_text="Numéro Flooz (ex: 97430290)")
    numero_mix = models.CharField(max_length=15, blank=True, default='', help_text="Numéro Mix by Yas (ex: 93354922)")
    photo = models.ImageField(upload_to='prestataires/', blank=True, null=True, help_text="Photo de profil du prestataire")
    solde = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text="Solde disponible pour retrait (FCFA)")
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
    
    TYPE_ABONNEMENT_CHOICES = (
        ('gratuit', 'Gratuit'),
        ('pro', 'Pro'),
        ('prestige', 'Prestige'),
    )
    type_abonnement = models.CharField(
        max_length=20,
        choices=TYPE_ABONNEMENT_CHOICES,
        default='gratuit',
        help_text="Type d'abonnement du prestataire"
    )
    date_expiration_abonnement = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date d'expiration de l'abonnement"
    )

    # Mémorise le dernier abonnement payant réellement payé (et sa date
    # d'expiration), indépendamment du plan actuellement sélectionné.
    # Cela permet à un prestataire qui repasse temporairement en Gratuit
    # de réactiver son abonnement Pro/Prestige plus tard SANS être facturé
    # une seconde fois, tant que la période de 30 jours déjà payée n'est
    # pas terminée.
    abonnement_paye_type = models.CharField(
        max_length=20,
        choices=TYPE_ABONNEMENT_CHOICES,
        default='gratuit',
        help_text="Dernier abonnement payant payé et encore valide"
    )
    abonnement_paye_expiration = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date d'expiration de l'abonnement payant mémorisé"
    )
    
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
        upload_to='kyc/identite/',
        blank=True,
        null=True,
        help_text="Pièce d'identité (CNI, Passeport, etc.)"
    )
    document_certification = models.ImageField(
        upload_to='kyc/certifs/',
        blank=True,
        null=True,
        help_text="Diplômes, certifications ou attestation d'atelier"
    )

    def __str__(self):
        return f"Prestataire: {self.user.username}"


class AbonnementSouscription(models.Model):
    """Mémorise, pour CHAQUE forfait payant (Pro et Prestige), l'état payé du
    prestataire de façon indépendante.

    Avant : un seul couple abonnement_paye_type / abonnement_paye_expiration
    existait sur Prestataire. Payer un 2e forfait (ex: Prestige après Pro)
    écrasait donc le souvenir du 1er, qui devenait perdu même s'il restait
    valide — le prestataire avait alors payé le Pro "pour rien".

    Avec un enregistrement séparé par type de forfait, un prestataire peut
    posséder Pro ET Prestige payés en même temps, et basculer librement
    entre Gratuit / Pro / Prestige (l'un à la fois étant actif) sans frais
    supplémentaires tant que la période de 30 jours déjà payée pour le
    forfait concerné n'est pas expirée.
    """
    prestataire = models.ForeignKey(
        Prestataire, on_delete=models.CASCADE, related_name='souscriptions_abonnement'
    )
    type_abonnement = models.CharField(
        max_length=20,
        choices=(('pro', 'Pro'), ('prestige', 'Prestige')),
    )
    date_expiration = models.DateTimeField(
        help_text="Date d'expiration de cette souscription payée"
    )
    date_paiement = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('prestataire', 'type_abonnement')

    def __str__(self):
        return f"{self.prestataire} - {self.type_abonnement} (exp: {self.date_expiration})"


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
    tx_reference_paygate = models.CharField(max_length=100, blank=True, default='')
    
    statut = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'En attente'), 
            ('confirme', 'Confirmé'), 
            ('echoue', 'Échoué')
        ],
        default='pending'
    )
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


from django.db.models.signals import post_save
from django.dispatch import receiver


@receiver(post_save, sender=Compte)
def create_profile(sender, instance, created, **kwargs):
    try:
        if instance.type_compte == 'client':
            Client.objects.get_or_create(user=instance)
        elif instance.type_compte == 'prestataire':
            Prestataire.objects.get_or_create(user=instance)
        if getattr(instance, 'is_staff', False):
            Administrateur.objects.get_or_create(user=instance)
    except Exception:
        pass  # Avoid signal errors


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
              ('reset', 'Réinitialisation du mot de passe'))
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
