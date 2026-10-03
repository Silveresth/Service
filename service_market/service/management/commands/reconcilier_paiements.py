"""Réconciliation des paiements Mobile Money restés « en attente ».

Cas couverts : callback PayGate jamais reçu (serveur en veille, réseau), application fermée
pendant le paiement. Chaque paiement en attente est revérifié auprès de PayGate (serveur à
serveur) et confirmé ou marqué échoué selon sa réponse. Aucun paiement n'est décrété échoué à
l'aveugle : au-delà de 24 h sans réponse définitive, les administrateurs sont prévenus.

À planifier toutes les 10 minutes (render.yaml : service « cron »).
"""
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from service.models import Compte, Paiement
from service.utils_notifications import create_notification
from service.views_split.payment import synchroniser_paiement_avec_paygate


class Command(BaseCommand):
    help = "Revérifie auprès de PayGate les paiements en attente (callback manqué, application fermée)."

    def add_arguments(self, parser):
        parser.add_argument('--delai', type=int, default=2,
                            help="Âge minimal (minutes) d'un paiement en attente avant vérification.")

    def handle(self, *args, **options):
        maintenant = timezone.now()
        en_attente = (Paiement.objects.filter(statut='pending', date_paiement__lte=maintenant - timedelta(minutes=options['delai']))
                      .exclude(transaction_ref=''))
        bilan = {'confirme': 0, 'echoue': 0, 'pending': 0}
        for paiement in en_attente.iterator():
            statut = synchroniser_paiement_avec_paygate(paiement)
            bilan[statut] = bilan.get(statut, 0) + 1

        bloques = Paiement.objects.filter(statut='pending', date_paiement__lt=maintenant - timedelta(hours=24)).count()
        if bloques:
            for admin in Compte.objects.filter(is_staff=True):
                create_notification(admin, f"{bloques} paiement(s) Mobile Money en attente depuis plus de 24 h : "
                                           f"vérification manuelle auprès de PayGate.", 'systeme')
        self.stdout.write(f"Réconciliation : {bilan['confirme']} confirmé(s), {bilan['echoue']} échoué(s), "
                          f"{bilan['pending']} toujours en attente, {bloques} à vérifier à la main.")
