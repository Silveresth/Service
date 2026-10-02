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
    Reservation,
)


class Command(BaseCommand):
    help = "Seed demo data with realistic Togolese names, services, and GPS coordinates."

    def add_arguments(self, parser):
        parser.add_argument(
            "--wipe",
            action="store_true",
            default=True,
            help="Supprime toutes les données existantes avant de seeder.",
        )

    def handle(self, *args, **options):
        wipe = bool(options["wipe"])
        User = get_user_model()

        with transaction.atomic():
            if wipe:
                self.stdout.write(self.style.WARNING("Wiping previous database records..."))
                Reservation.objects.all().delete()
                Service.objects.all().delete()
                Atelier.objects.all().delete()
                Categorie.objects.all().delete()
                Client.objects.all().delete()
                Prestataire.objects.all().delete()
                # Supprimer tous les utilisateurs non superusers
                Compte.objects.filter(is_superuser=False).delete()

            # 1) Catégories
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
            clients = []
            for username, tel, addr in clients_data:
                user = User.objects.create_user(
                    username=username,
                    password="Seed1234!",
                    email=f"{username}@servicemarket.tg",
                    telephone=tel,
                    adresse=addr,
                    type_compte="client",
                )
                client = Client.objects.get(user=user)
                clients.append(client)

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
            prestataires = []
            for username, tel, addr, spec, plan in prests_data:
                user = User.objects.create_user(
                    username=username,
                    password="Seed1234!",
                    email=f"{username}@servicemarket.tg",
                    telephone=tel,
                    adresse=addr,
                    type_compte="prestataire",
                )
                exp_date = timezone.now() + timezone.timedelta(days=30) if plan != "standard" else None
                prest = Prestataire.objects.get(user=user)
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
            services = {}
            for name, prest_uname, cat_name, price, desc in services_data:
                prest = next(p for p in prestataires if p.user.username == prest_uname)
                cat = categories[cat_name]
                srv = Service.objects.create(
                    nom=name,
                    prestataire=prest,
                    categorie=cat,
                    prix=price,
                    description=desc,
                    disponibilite=True,
                )
                services[prest_uname] = srv

            # 5) Ateliers avec coordonnées GPS précises au Togo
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
                prest = next(p for p in prestataires if p.user.username == prest_uname)
                Atelier.objects.create(
                    nom=name,
                    prestataire=prest,
                    adresse=addr,
                    latitude=lat,
                    longitude=lng,
                    telephone=prest.user.telephone,
                    description="Notre atelier principal pour vous servir à Lomé. Travaux garantis.",
                    est_actif=True,
                )

            # 6) Réservations avec coordonnées GPS valides (pour tester "Intervenir" sans erreur)
            self.stdout.write("Creating reservations...")
            res_data = [
                # Réservation 1 : En attente de confirmation (Amadou / Peinture) - Prix non fixé
                ("koffi", "amadou", "Tokoin Ouest, Rue des Artisans, Lomé", 6.126580, 1.233456, "en_attente", False, False, 0, "Peinture complète d'un salon de 30m² en blanc satiné."),
                # Réservation 2 : En attente de paiement final (Kodjo / Plomberie) - Confirmée, Prix fixé
                ("fatou", "kodjo", "Agoè-Assiyéyé, Lomé", 6.206580, 1.243456, "en_attente_paiement", True, True, 12000, "Fuite d'eau sous l'évier de la cuisine."),
                # Réservation 3 : En attente des frais (Michel / Électricité) - Prix non fixé
                ("aminata", "michel", "Bè Kpota, Lomé", 6.136580, 1.253456, "en_attente_frais", False, False, 0, "Installation de 4 nouveaux plafonniers et vérification des prises."),
                # Réservation 4 : Terminée (Folly / Climatisation) - Prix fixé
                ("moussa", "folly", "Adidogomé Amadahomé, Lomé", 6.156580, 1.213456, "terminee", True, True, 20000, "Nettoyage annuel de deux splits."),
                # Réservation 5 : Confirmée (Yao / Maçonnerie) - Prix fixé
                ("mariama", "yao", "Sogbossito, Lomé", 6.186580, 1.223456, "confirmee", True, True, 45000, "Montage d'un petit mur de clôture de 5 mètres."),
                # Nouvelles réservations pour faire 10
                ("abdoul", "alio", "Tokoin, Lomé", 6.125000, 1.234000, "confirmee", True, True, 40000, "Fabrication d'une table à manger en teck."),
                ("essenam", "boris", "Agoè, Lomé", 6.207000, 1.244000, "en_attente", False, False, 0, "Bruit suspect sous le capot de ma voiture."),
                ("mawuli", "chris", "Bè, Lomé", 6.137000, 1.254000, "terminee", True, True, 10000, "Mon PC ne s'allume plus du tout."),
                ("esther", "delali", "Adidogomé, Lomé", 6.157000, 1.214000, "confirmee", True, True, 8000, "Tresses rasta simples pour samedi matin."),
                ("kwami", "edem", "Sogbossito, Lomé", 6.187000, 1.224000, "en_attente_paiement", True, True, 15000, "Ménage complet après déménagement."),
            ]
            for client_uname, prest_uname, lieu, lat, lng, status, confirmed, fixed, price, notes in res_data:
                client = next(c for c in clients if c.user.username == client_uname)
                srv = services[prest_uname]
                
                Reservation.objects.create(
                    client=client,
                    service=srv,
                    montant=price,
                    prix_fixe=fixed,
                    statut=status,
                    lieu=lieu,
                    latitude=lat,
                    longitude=lng,
                    notes=notes,
                    confirmation=confirmed,
                    date_debut=timezone.now() + timezone.timedelta(days=2),
                )

            self.stdout.write(self.style.SUCCESS("Database successfully seeded with 10 records per table!"))
