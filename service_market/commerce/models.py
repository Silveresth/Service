"""Vente de matériaux (quincailleries) et livraisons / courses (zémidjans).

Organisation :
- Boutique → Produit          : une quincaillerie publie ses prix.
- Commande → LigneCommande    : le client (ou l'artisan) commande à UNE boutique ;
                                retrait sur place ou livraison.
- Livreur                     : zémidjan inscrit, validé par un administrateur.
- Course                      : récupérer / déposer un objet (course libre, ou livraison d'une commande).
Paiement : à la livraison / au retrait (espèces ou Mobile Money remis au vendeur / au livreur).
La commission de la plateforme est ensuite prélevée sur le portefeuille du vendeur / du livreur
(service/offres.py). Montants en francs CFA (XOF), entiers.
"""
import secrets

from django.conf import settings
from django.db import models

from service.stockage import NomAleatoire, stockage_documents


class Boutique(models.Model):
    STATUTS = (('active', 'Active'), ('suspendue', 'Suspendue'))
    proprietaire = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='boutique')
    nom = models.CharField(max_length=120)
    description = models.TextField(blank=True, default='')
    telephone = models.CharField(max_length=20)
    adresse = models.CharField(max_length=255)
    ville = models.CharField(max_length=80, blank=True, default='')
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    photo = models.ImageField(upload_to='boutiques/', blank=True, null=True)
    livraison_possible = models.BooleanField(default=True)
    statut = models.CharField(max_length=20, choices=STATUTS, default='active')
    date_creation = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['nom']

    def __str__(self):
        return self.nom


class Produit(models.Model):
    # Libellés des anciennes catégories (codes) ; toute autre catégorie est libre (rayon choisi par la boutique)
    LIBELLES_CATEGORIES = {
        'ciment': 'Ciment & maçonnerie', 'fer': 'Fer & métal', 'plomberie': 'Plomberie',
        'electricite': 'Électricité', 'peinture': 'Peinture', 'bois': 'Bois & menuiserie',
        'carrelage': 'Carrelage & revêtement', 'outillage': 'Outillage', 'quincaillerie': 'Quincaillerie',
        'autre': 'Autre',
    }
    UNITES = (('piece', 'pièce'), ('sac', 'sac'), ('metre', 'mètre'), ('kg', 'kg'), ('litre', 'litre'),
              ('lot', 'lot'), ('rouleau', 'rouleau'), ('m2', 'm²'))
    boutique = models.ForeignKey(Boutique, on_delete=models.CASCADE, related_name='produits')
    nom = models.CharField(max_length=150)
    description = models.TextField(blank=True, default='')
    categorie = models.CharField(max_length=60, default='autre', help_text='Rayon libre (ex. « Téléphonie », « Ciment & maçonnerie »)')
    prix = models.PositiveIntegerField(help_text='Prix unitaire en FCFA')
    unite = models.CharField(max_length=10, choices=UNITES, default='piece')
    stock = models.PositiveIntegerField(null=True, blank=True, help_text='Vide = stock non suivi')
    photo = models.ImageField(upload_to='produits/', blank=True, null=True)
    est_disponible = models.BooleanField(default=True)
    date_maj = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['nom']
        indexes = [models.Index(fields=['categorie', 'est_disponible'])]

    @classmethod
    def libelle(cls, categorie):
        """Libellé affiché d'une catégorie (ancien code ou texte libre)."""
        return cls.LIBELLES_CATEGORIES.get(categorie, categorie or 'Autre')

    @property
    def libelle_categorie(self):
        return self.libelle(self.categorie)

    def __str__(self):
        return f'{self.nom} ({self.boutique})'


def code_livraison():
    return f'{secrets.randbelow(10 ** 4):04d}'


# Alias : dans la classe Course, le nom « code_livraison » désigne le CHAMP, pas cette fonction
code_aleatoire = code_livraison


class Commande(models.Model):
    STATUTS = (
        ('en_attente', 'En attente de la boutique'), ('confirmee', 'Confirmée'), ('prete', 'Prête'),
        ('en_livraison', 'En livraison'), ('terminee', 'Terminée'), ('refusee', 'Refusée'), ('annulee', 'Annulée'),
    )
    MODES = (('retrait', 'Retrait en boutique'), ('livraison', 'Livraison'))
    client = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='commandes')
    boutique = models.ForeignKey(Boutique, on_delete=models.CASCADE, related_name='commandes')
    statut = models.CharField(max_length=20, choices=STATUTS, default='en_attente')
    mode = models.CharField(max_length=10, choices=MODES, default='retrait')
    adresse_livraison = models.CharField(max_length=255, blank=True, default='')
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    note = models.TextField(blank=True, default='')
    total_produits = models.PositiveIntegerField(default=0)
    frais_livraison = models.PositiveIntegerField(default=0)
    # Bon de livraison (fidélité) payé par la plateforme : le client règle frais − remise
    remise_livraison = models.PositiveIntegerField(default=0)
    # Commission de la plateforme sur les produits (prélevée sur le portefeuille de la boutique à la remise)
    commission = models.PositiveIntegerField(default=0)
    code_retrait = models.CharField(max_length=4, default=code_livraison)
    date_creation = models.DateTimeField(auto_now_add=True)
    date_maj = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date_creation']
        indexes = [models.Index(fields=['boutique', 'statut']), models.Index(fields=['client', 'statut'])]

    @property
    def total(self):
        """Ce que le client paie (produits + livraison − bon de livraison)."""
        return self.total_produits + self.frais_livraison - self.remise_livraison


class LigneCommande(models.Model):
    commande = models.ForeignKey(Commande, on_delete=models.CASCADE, related_name='lignes')
    produit = models.ForeignKey(Produit, on_delete=models.SET_NULL, null=True, related_name='+')
    nom_produit = models.CharField(max_length=150)
    prix_unitaire = models.PositiveIntegerField()
    quantite = models.PositiveIntegerField()

    @property
    def sous_total(self):
        return self.prix_unitaire * self.quantite


class Livreur(models.Model):
    STATUTS = (('en_attente', 'En attente de validation'), ('valide', 'Validé'), ('refuse', 'Refusé'),
               ('suspendu', 'Suspendu'))
    VEHICULES = (('moto', 'Moto (zémidjan)'), ('tricycle', 'Tricycle'), ('voiture', 'Voiture'))
    compte = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='livreur')
    vehicule = models.CharField(max_length=10, choices=VEHICULES, default='moto')
    immatriculation = models.CharField(max_length=20)
    zone = models.CharField(max_length=120, blank=True, default='', help_text='Quartiers desservis')
    statut = models.CharField(max_length=12, choices=STATUTS, default='en_attente')
    disponible = models.BooleanField(default=False)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    # Vérification d'identité (contrôlée par un administrateur avant la première course)
    piece_identite_recto = models.ImageField(storage=stockage_documents, upload_to=NomAleatoire('kyc/livreurs'), blank=True, null=True)
    piece_identite_verso = models.ImageField(storage=stockage_documents, upload_to=NomAleatoire('kyc/livreurs'), blank=True, null=True)
    selfie = models.ImageField(storage=stockage_documents, upload_to=NomAleatoire('kyc/livreurs'), blank=True, null=True)
    selfie_defi = models.CharField(max_length=200, blank=True, default='')
    permis_conduire = models.ImageField(storage=stockage_documents, upload_to=NomAleatoire('kyc/livreurs'), blank=True, null=True)
    photo_vehicule = models.ImageField(storage=stockage_documents, upload_to=NomAleatoire('kyc/livreurs'), blank=True, null=True)
    photo_plaque = models.ImageField(storage=stockage_documents, upload_to=NomAleatoire('kyc/livreurs'), blank=True, null=True)

    # Documents exigés avant la validation (champ → libellé)
    DOCUMENTS = {
        'piece_identite_recto': "pièce d'identité (recto)",
        'piece_identite_verso': "pièce d'identité (verso)",
        'selfie': 'selfie avec le geste demandé',
        'permis_conduire': 'permis de conduire',
        'photo_vehicule': 'photo du véhicule',
        'photo_plaque': "photo de la plaque d'immatriculation",
    }

    def documents_manquants(self):
        return [libelle for champ, libelle in self.DOCUMENTS.items() if not getattr(self, champ)]
    motif_refus = models.CharField(max_length=255, blank=True, default='')
    date_inscription = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.compte} ({self.get_vehicule_display()})'


class Course(models.Model):
    STATUTS = (
        ('en_attente', 'Recherche d’un livreur'), ('acceptee', 'Livreur en route'), ('recuperee', 'Objet récupéré'),
        ('livree', 'Livrée'), ('annulee', 'Annulée'),
    )
    TYPES = (('course', 'Course'), ('commande', 'Livraison de commande'))
    demandeur = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='courses_demandees')
    livreur = models.ForeignKey(Livreur, on_delete=models.SET_NULL, null=True, blank=True, related_name='courses')
    type = models.CharField(max_length=10, choices=TYPES, default='course')
    commande = models.OneToOneField(Commande, on_delete=models.CASCADE, null=True, blank=True, related_name='course')
    description = models.CharField(max_length=500)
    adresse_depart = models.CharField(max_length=255)
    latitude_depart = models.DecimalField(max_digits=9, decimal_places=6)
    longitude_depart = models.DecimalField(max_digits=9, decimal_places=6)
    adresse_arrivee = models.CharField(max_length=255)
    latitude_arrivee = models.DecimalField(max_digits=9, decimal_places=6)
    longitude_arrivee = models.DecimalField(max_digits=9, decimal_places=6)
    distance_km = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    prix = models.PositiveIntegerField()  # prix de la course (ce que le livreur gagne avant commission)
    # Bon de livraison du programme de fidélité : payé par la plateforme, le client verse prix − remise
    remise_fidelite = models.PositiveIntegerField(default=0)
    # Commission de la plateforme, réglée sur le portefeuille du livreur à la livraison
    commission = models.PositiveIntegerField(default=0)
    statut = models.CharField(max_length=12, choices=STATUTS, default='en_attente')
    code_livraison = models.CharField(max_length=4, default=code_livraison)  # détenu par le destinataire
    code_recuperation = models.CharField(max_length=4, default=code_aleatoire)  # détenu par le livreur (commande en boutique)
    date_creation = models.DateTimeField(auto_now_add=True)
    date_maj = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date_creation']
        indexes = [models.Index(fields=['statut']), models.Index(fields=['livreur', 'statut'])]
