from django.core.management.base import BaseCommand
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
]


class Command(BaseCommand):
    help = "Insere 20 categories de services dans la base de données (skip si deja existantes)"

    def handle(self, *args, **options):
        created_count = 0
        skipped_count = 0

        for cat in CATEGORIES:
            obj, created = Categorie.objects.get_or_create(
                nom=cat["nom"],
                defaults={"icone": cat["icone"]},
            )
            if created:
                created_count += 1
                self.stdout.write(self.style.SUCCESS(f"  [CREEE] {obj.nom}"))
            else:
                skipped_count += 1
                self.stdout.write(self.style.WARNING(f"  [EXISTANTE] {obj.nom}"))

        self.stdout.write(
            self.style.SUCCESS(
                f"\nTermine : {created_count} categorie(s) creee(s), "
                f"{skipped_count} deja existante(s)."
            )
        )
