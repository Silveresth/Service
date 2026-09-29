"""Envoie les rappels automatiques du jour (à planifier une fois par jour).
Usage : python manage.py envoyer_relances"""
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from service.models import Compte
from service.relances import verifier_relances


class Command(BaseCommand):
    help = "Envoie au plus un rappel (profil incomplet, livreur, boutique, fidélité…) à chaque utilisateur actif."

    def handle(self, *args, **options):
        # Utilisateurs venus au moins une fois ces 60 derniers jours (inutile de relancer les comptes abandonnés)
        actifs = Compte.objects.filter(is_active=True, is_staff=False,
                                       last_login__gte=timezone.now() - timedelta(days=60))
        envoyes = 0
        for user in actifs.iterator():
            if verifier_relances(user, forcer=True):
                envoyes += 1
        self.stdout.write(self.style.SUCCESS(f'{envoyes} rappel(s) envoyé(s).'))
