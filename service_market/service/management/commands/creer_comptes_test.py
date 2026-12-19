import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from service.models import Client, Prestataire

# (nom d'utilisateur, type de compte, prénom, variable contenant le mot de passe)
COMPTES = [
    ('verif_client', 'client', 'Client', 'PLAY_TEST_CLIENT_PASSWORD'),
    ('verif_pro', 'prestataire', 'Prestataire', 'PLAY_TEST_PRO_PASSWORD'),
]


class Command(BaseCommand):
    """Comptes remis aux vérificateurs de Google Play.

    Relançable : le mot de passe est remis à celui de l'environnement, et un compte supprimé
    pendant la vérification est recréé. Le prestataire n'a ni service ni atelier, pour ne pas
    apparaître dans les recherches des vrais clients.
    """
    help = "Crée ou remet en état les comptes de test Google Play (mots de passe dans l'environnement)."

    def handle(self, *args, **options):
        Compte = get_user_model()
        for username, type_compte, prenom, variable in COMPTES:
            mot_de_passe = os.environ.get(variable, '')
            if not mot_de_passe:
                self.stdout.write(f'{username} : ignoré ({variable} non renseignée)')
                continue
            with transaction.atomic():
                compte, _ = Compte.objects.get_or_create(username=username, defaults={
                    'type_compte': type_compte, 'first_name': prenom, 'last_name': 'Google Play',
                    'telephone': '', 'adresse': 'Lomé'})
                compte.type_compte = type_compte
                compte.is_active = True
                compte.set_password(mot_de_passe)
                compte.save()
                if type_compte == 'client':
                    Client.objects.get_or_create(user=compte)
                else:
                    prestataire, _ = Prestataire.objects.get_or_create(user=compte)
                    prestataire.specialite = prestataire.specialite or 'Plomberie'
                    prestataire.statut_activite = 'hors_ligne'
                    prestataire.save(update_fields=['specialite', 'statut_activite'])
            self.stdout.write(self.style.SUCCESS(f'{username} : prêt'))
