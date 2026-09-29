from django.core.management.base import BaseCommand
from django.db import IntegrityError, transaction
from service.models import Categorie


CATEGORIES = [
    {"nom": "Plomberie",             "icone": "bi-droplet-fill"},
    {"nom": "Électricité",           "icone": "bi-lightning-charge-fill"},
    {"nom": "Climatisation & Froid", "icone": "bi-thermometer-snow"},
    {"nom": "Menuiserie",            "icone": "bi-tools"},
    {"nom": "Maçonnerie",            "icone": "bi-building"},
    {"nom": "Peinture",              "icone": "bi-palette-fill"},
    {"nom": "Nettoyage",             "icone": "bi-brush-fill"},
    {"nom": "Jardinage",             "icone": "bi-tree-fill"},
    {"nom": "Informatique",          "icone": "bi-pc-display"},
    {"nom": "Coiffure & Beauté",     "icone": "bi-scissors"},
    {"nom": "Couture & Mode",        "icone": "bi-thread"},
    {"nom": "Mécanique Auto",        "icone": "bi-wrench-adjustable-fill"},
    {"nom": "Transport & Livraison", "icone": "bi-truck-fill"},
    {"nom": "Photographie",          "icone": "bi-camera-fill"},
    {"nom": "Cours & Formation",     "icone": "bi-mortarboard-fill"},
    {"nom": "Cuisine & Traiteur",    "icone": "bi-egg-fried"},
    {"nom": "Santé & Bien-être",     "icone": "bi-heart-pulse-fill"},
    {"nom": "Sécurité",              "icone": "bi-shield-lock-fill"},
    {"nom": "Déménagement",          "icone": "bi-box-seam-fill"},
    {"nom": "Autres Services",       "icone": "bi-grid-fill"},
    {"nom": "Baby-sitting & Nounou", "icone": "bi-person-hearts"},
    {"nom": "Comptabilité & Fiscalité", "icone": "bi-calculator"},
    {"nom": "Traduction & Rédaction", "icone": "bi-translate"},
    {"nom": "Coach Sportif & Fitness", "icone": "bi-activity"},
    {"nom": "Événementiel & DJ", "icone": "bi-music-player"},
    {"nom": "Garde d'animaux", "icone": "bi-heart-fill"},
    {"nom": "Décoration d'intérieur", "icone": "bi-lightbulb"},
    {"nom": "Dépannage Électroménager", "icone": "bi-plug"},
    {"nom": "Secrétariat & Impression", "icone": "bi-printer"},
    {"nom": "Serrurerie", "icone": "bi-key"},
    {"nom": "Vitrerie", "icone": "bi-window"},
    {"nom": "Soudure & Métallurgie", "icone": "bi-hammer"},
    {"nom": "Carrelage & Revêtement", "icone": "bi-grid-3x3-gap"},
    {"nom": "Maquillage & Esthétique", "icone": "bi-brush"},
    {"nom": "Lavage Auto", "icone": "bi-droplet-half"},
    {"nom": "Maintenance Piscine", "icone": "bi-water"},
    {"nom": "Bricolage à domicile", "icone": "bi-wrench"},
    {"nom": "Installation Alarme & Caméra", "icone": "bi-eye"},
    {"nom": "Livraison de colis", "icone": "bi-bag-fill"},
    {"nom": "Conseil Juridique", "icone": "bi-journal-text"},
]


class Command(BaseCommand):
    help = "Insere 20 categories de services dans la base de données (skip si deja existantes)"

    def handle(self, *args, **options):
        created_count = 0
        skipped_count = 0

        for cat in CATEGORIES:
            existing = Categorie.objects.filter(nom__iexact=cat["nom"])
            if existing.exists():
                obj = existing.first()
                skipped_count += 1
                self.stdout.write(self.style.WARNING(f"  [EXISTANTE] {obj.nom}"))
            else:
                try:
                    with transaction.atomic():
                        obj = Categorie.objects.create(nom=cat["nom"], icone=cat["icone"])
                except IntegrityError:
                    # Créée au même moment par un autre lancement de la commande
                    skipped_count += 1
                    continue
                created_count += 1
                self.stdout.write(self.style.SUCCESS(f"  [CREEE] {obj.nom}"))


        self.stdout.write(
            self.style.SUCCESS(
                f"\nTermine : {created_count} categorie(s) creee(s), "
                f"{skipped_count} deja existante(s)."
            )
        )
