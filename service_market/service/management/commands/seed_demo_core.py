from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from service.models import (
    Compte,
    Client,
    Prestataire,
    Categorie,
    Service,
    Atelier,
)


class Command(BaseCommand):
    help = "Seed demo core data (utilisateurs + services + ateliers) sans seed de Réservations."

    def add_arguments(self, parser):
        parser.add_argument(
            "--wipe",
            action="store_true",
            default=False,
            help="Supprime les données core avant de seeder (mais ne touche jamais aux Réservations).",
        )

    def handle(self, *args, **options):
        wipe = bool(options["wipe"])
        User = get_user_model()

        with transaction.atomic():
            if wipe:
                self.stdout.write(self.style.WARNING("Wiping core database records (sans réservations)..."))
                # Ne pas toucher aux réservations
                Service.objects.all().delete()
                Atelier.objects.all().delete()
                Categorie.objects.all().delete()
                Client.objects.all().delete()
                Prestataire.objects.all().delete()
                # Supprimer tous les utilisateurs non superusers
                Compte.objects.filter(is_superuser=False).delete()

            # 1) Catégories (optionnel mais nécessaire pour les services)
            self.stdout.write("Creating categories...")
            cats_data = [
                ("Peinture", "bi-palette"),
                ("Électricité", "bi-lightning"),
                ("Plomberie", "bi-droplet"),
                ("Maçonnerie", "bi-building"),
                ("Climatisation", "bi-thermometer"),
                ("Menuiserie", "bi-tools"),
                ("Mécanique", "bi-wrench"),
                ("Informatique", "bi-pc-display"),
                ("Coiffure", "bi-scissors"),
                ("Ménage", "bi-trash"),
            ]
            categories = {}
            for name, icon in cats_data:
                existing = Categorie.objects.filter(nom__iexact=name)
                if existing.exists():
                    cat = existing.first()
                else:
                    cat = Categorie.objects.create(nom=name, icone=icon)
                categories[name] = cat


            # 2) Clients
            self.stdout.write("Creating clients...")
            clients_data = [
                ("koffi", "90123456", "Tokoin, Lomé"),
                ("fatou", "91234567", "Agoè, Lomé"),
                ("aminata", "92345678", "Bè, Lomé"),
                ("moussa", "93456789", "Adidogomé, Lomé"),
                ("mariama", "94567890", "Sogbossito, Lomé"),
                ("abdoul", "90111111", "Tokoin, Lomé"),
                ("essenam", "91222222", "Agoè, Lomé"),
                ("mawuli", "92333333", "Bè, Lomé"),
                ("esther", "93444444", "Adidogomé, Lomé"),
                ("kwami", "94555555", "Sogbossito, Lomé"),
            ]

            for username, tel, addr in clients_data:
                user, _ = User.objects.get_or_create(
                    username=username,
                    defaults={
                        "email": f"{username}@servicemarket.tg",
                        "telephone": tel,
                        "adresse": addr,
                        "type_compte": "client",
                    },
                )
                # Assure le bon type/infos si déjà existant
                user.email = f"{username}@servicemarket.tg"
                user.telephone = tel
                user.adresse = addr
                user.type_compte = "client"
                user.set_password("Seed1234!")
                user.save()

                Client.objects.get_or_create(user=user)

            # 3) Prestataires
            self.stdout.write("Creating prestataires...")
            prests_data = [
                ("amadou", "95678901", "Tokoin Ouest, Lomé", "Peinture", "standard"),
                ("michel", "96789012", "Agoè Carrefour, Lomé", "Électricité", "pro"),
                ("kodjo", "97890123", "Bè Bassin, Lomé", "Plomberie", "pro"),
                ("yao", "98901234", "Adidogomé Route, Lomé", "Maçonnerie", "pro"),
                ("folly", "99012345", "Sogbossito Station, Lomé", "Climatisation", "standard"),
                ("alio", "95666666", "Tokoin Ouest, Lomé", "Menuiserie", "standard"),
                ("boris", "96777777", "Agoè Carrefour, Lomé", "Mécanique", "pro"),
                ("chris", "97888888", "Bè Bassin, Lomé", "Informatique", "pro"),
                ("delali", "98999999", "Adidogomé Route, Lomé", "Coiffure", "pro"),
                ("edem", "99000000", "Sogbossito Station, Lomé", "Ménage", "standard"),
            ]

            now = timezone.now()
            prestataires = []
            for username, tel, addr, spec, plan in prests_data:
                user, _ = User.objects.get_or_create(
                    username=username,
                    defaults={
                        "email": f"{username}@servicemarket.tg",
                        "telephone": tel,
                        "adresse": addr,
                        "type_compte": "prestataire",
                    },
                )
                user.email = f"{username}@servicemarket.tg"
                user.telephone = tel
                user.adresse = addr
                user.type_compte = "prestataire"
                user.set_password("Seed1234!")
                user.save()

                prest, _ = Prestataire.objects.get_or_create(user=user)
                exp_date = now + timezone.timedelta(days=30) if plan != "standard" else None
                prest.specialite = spec
                prest.numero_flooz = f"228{tel}"
                prest.numero_mix = f"228{tel}"
                # Formule au niveau du compte (offres.py) : « standard » = Essentiel
                user.formule = 'gratuit' if plan == "standard" else plan
                user.formule_expiration = exp_date
                user.save(update_fields=['formule', 'formule_expiration'])
                prest.statut_verification = 'verifie'
                prest.save()


                prestataires.append(prest)

            # 4) Services
            self.stdout.write("Creating services...")
            services_data = [
                ("Peinture complète & Rénovation", "amadou", "Peinture", 35000, "Mise en peinture intérieure et extérieure, préparation des supports et finitions soignées."),
                ("Installation & Dépannage Électrique", "michel", "Électricité", 15000, "Remise aux normes, dépannage rapide de tableau électrique, installation de luminaires."),
                ("Dépannage Plomberie & Fuites", "kodjo", "Plomberie", 12000, "Recherche et réparation de fuites, débouchage de canalisations, robinetterie."),
                ("Rénovation Maçonnerie & Cloisons", "yao", "Maçonnerie", 45000, "Montage de murs, chapes, pose de carrelage et petites rénovations intérieures."),
                ("Maintenance Climatisation & Pose", "folly", "Climatisation", 20000, "Entretien régulier de climatiseurs, pose de systèmes split et réparation de pannes."),
                ("Conception de Meubles & Portes", "alio", "Menuiserie", 40000, "Fabrication et pose de meubles de cuisine, portes en bois massif et placards."),
                ("Diagnostic & Réparation Moteur", "boris", "Mécanique", 25000, "Entretien régulier, vidange, réparation de freins, suspension et moteur."),
                ("Dépannage Informatique & Virus", "chris", "Informatique", 10000, "Suppression de virus, réinstallation Windows, nettoyage PC et récupération de données."),
                ("Coiffure & Tresses Africaines", "delali", "Coiffure", 8000, "Tresses de tout type, soins capillaires et coiffures pour événements."),
                ("Nettoyage de Maison & Bureaux", "edem", "Ménage", 15000, "Grand ménage régulier ou après travaux pour particuliers et entreprises."),
            ]

            prest_by_user = {p.user.username: p for p in prestataires}
            for name, prest_uname, cat_name, price, desc in services_data:
                prest = prest_by_user[prest_uname]
                cat = categories[cat_name]

                # Upsert-ish : on identifie par (prestataire, nom)
                srv, _ = Service.objects.get_or_create(
                    prestataire=prest,
                    nom=name,
                    defaults={
                        "categorie": cat,
                        "prix": price,
                        "description": desc,
                        "disponibilite": True,
                    },
                )
                srv.categorie = cat
                srv.prix = price
                srv.description = desc
                srv.disponibilite = True
                srv.save()

            # 5) Ateliers
            self.stdout.write("Creating ateliers...")
            ateliers_data = [
                ("Atelier Peinture Amadou", "amadou", "Tokoin (marché de la peinture), Lomé", 6.125580, 1.232456),
                ("Michel Tech Électricité", "michel", "Agoè (face station Total), Lomé", 6.205580, 1.242456),
                ("Ets Kodjo Plomberie", "kodjo", "Bè (près de la lagune), Lomé", 6.135580, 1.252456),
                ("Yao Bâtiment Maçonnerie", "yao", "Adidogomé (route d'Atakpamé), Lomé", 6.155580, 1.212456),
                ("Folly Froid Climatisation", "folly", "Sogbossito (carrefour Blue), Lomé", 6.185580, 1.222456),
                ("Alio Bois Menuiserie", "alio", "Tokoin (rue du Bois), Lomé", 6.124800, 1.233000),
                ("Garage Auto Boris", "boris", "Agoè (près de l'échangeur), Lomé", 6.206000, 1.243000),
                ("Chris Informatique Service", "chris", "Bè (près du marché), Lomé", 6.136000, 1.253000),
                ("Delali Coiffure Salon", "delali", "Adidogomé (face station shell), Lomé", 6.156000, 1.213000),
                ("Edem Propreté Services", "edem", "Sogbossito (carrefour central), Lomé", 6.186000, 1.223000),
            ]

            for name, prest_uname, addr, lat, lng in ateliers_data:
                prest = prest_by_user[prest_uname]

                atelier, _ = Atelier.objects.get_or_create(
                    prestataire=prest,
                    nom=name,
                    defaults={
                        "adresse": addr,
                        "latitude": lat,
                        "longitude": lng,
                        "telephone": prest.user.telephone,
                        "description": "Notre atelier principal pour vous servir à Lomé. Travaux garantis.",
                        "est_actif": True,
                    },
                )
                atelier.adresse = addr
                atelier.latitude = lat
                atelier.longitude = lng
                atelier.telephone = prest.user.telephone
                atelier.description = "Notre atelier principal pour vous servir à Lomé. Travaux garantis."
                atelier.est_actif = True
                atelier.save()

        self.stdout.write(self.style.SUCCESS("Database seeded (users + services + ateliers). Réservations non touchées."))

