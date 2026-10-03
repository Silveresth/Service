"""Correctifs de l'audit de sécurité : suppression de compte, réconciliation des paiements,
paiement tardif et remboursements tracés, codes à 4 chiffres limités en essais, simulation."""
from datetime import timedelta
from io import StringIO
from unittest import mock

from django.core.cache import cache
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from service.models import Categorie, Client, Compte, Paiement, Prestataire, Reservation, Service


def compte(nom, type_compte='client', **extra):
    return Compte.objects.create_user(username=nom, password='x-Str0ng-pass', type_compte=type_compte,
                                      email=f'{nom}@example.com', telephone='90' + str(abs(hash(nom)))[:6],
                                      adresse='Lomé', **extra)


class AuditTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.cat = Categorie.objects.create(nom='Plomberie', icone='x')
        self.u_art = compte('artisan', 'prestataire')
        self.art = Prestataire.objects.get(user=self.u_art)
        self.u_cli = compte('client')
        self.cli = Client.objects.get(user=self.u_cli)
        self.service = Service.objects.create(prestataire=self.art, nom='Fuite', categorie=self.cat, description='d')
        self.admin = compte('admin', is_staff=True)

    # ── Suppression de compte ──
    def _code_suppression(self, user):
        with mock.patch('service.otp._envoyer_email', return_value=True) as envoi:
            self.client.force_authenticate(user)
            r = self.client.post('/api/comptes/envoyer-code/', {'objet': 'suppression'}, format='json')
            self.assertEqual(r.status_code, 200, r.data)
            texte = envoi.call_args[0][2]
        import re
        return re.search(r'\b(\d{6})\b', texte).group(1)

    def test_suppression_anonymise_et_conserve_les_paiements(self):
        resa = Reservation.objects.create(client=self.cli, service=self.service, montant=5000, statut='terminee')
        p = Paiement.objects.create(reservation=resa, montant_total=5000, statut='confirme', transaction_ref='SMX1')
        code = self._code_suppression(self.u_cli)
        r = self.client.post('/api/comptes/supprimer-mon-compte/', {'code': code}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.u_cli.refresh_from_db()
        self.assertFalse(self.u_cli.is_active)
        self.assertEqual((self.u_cli.username, self.u_cli.email, self.u_cli.telephone), (f'supprime_{self.u_cli.pk}', None, ''))
        self.assertFalse(self.u_cli.has_usable_password())
        self.assertTrue(Paiement.objects.filter(pk=p.pk).exists())  # trace financière conservée
        self.assertTrue(Reservation.objects.filter(pk=resa.pk).exists())
        # Plus de connexion possible
        self.client.force_authenticate(None)
        r = self.client.post('/api/auth/login/', {'username': 'client', 'password': 'x-Str0ng-pass'}, format='json')
        self.assertNotEqual(r.status_code, 200)

    def test_suppression_refusee_si_activite_en_cours_ou_portefeuille(self):
        Reservation.objects.create(client=self.cli, service=self.service, montant=0, statut='en_attente')
        self.client.force_authenticate(self.u_cli)
        r = self.client.post('/api/comptes/supprimer-mon-compte/', {'code': '123456'}, format='json')
        self.assertEqual(r.status_code, 400)
        self.assertIn('réservations', r.data['error'])
        Compte.objects.filter(pk=self.u_art.pk).update(solde=-1500)
        self.client.force_authenticate(Compte.objects.get(pk=self.u_art.pk))
        r = self.client.post('/api/comptes/supprimer-mon-compte/', {'code': '123456'}, format='json')
        self.assertIn('portefeuille', r.data['error'])

    def test_suppression_brute_interdite(self):
        self.client.force_authenticate(self.u_cli)
        self.assertEqual(self.client.delete(f'/api/comptes/{self.u_cli.pk}/').status_code, 405)
        self.assertTrue(Compte.objects.get(pk=self.u_cli.pk).is_active)

    # ── Réconciliation et paiement tardif ──
    def test_reconciliation_confirme_un_paiement_sans_callback(self):
        resa = Reservation.objects.create(client=self.cli, service=self.service, montant=5000, prix_fixe=True,
                                          statut='en_attente_paiement')
        p = Paiement.objects.create(reservation=resa, montant_total=5000, statut='pending', transaction_ref='SMREC1')
        Paiement.objects.filter(pk=p.pk).update(date_paiement=timezone.now() - timedelta(minutes=5))
        with mock.patch('service.views_split.payment.verifier_statut_paygate', return_value={'status': 0, 'amount': 5000}):
            call_command('reconcilier_paiements', stdout=StringIO())
        p.refresh_from_db()
        resa.refresh_from_db()
        self.assertEqual((p.statut, resa.statut), ('confirme', 'confirmee'))

    def test_paiement_tardif_apres_annulation_a_rembourser(self):
        resa = Reservation.objects.create(client=self.cli, service=self.service, montant=5000, prix_fixe=True,
                                          statut='annulee')
        p = Paiement.objects.create(reservation=resa, montant_total=5000, statut='pending', transaction_ref='SMTARD')
        from service.views_split.payment import appliquer_confirmation_paiement
        appliquer_confirmation_paiement(p.pk)
        p.refresh_from_db()
        resa.refresh_from_db()
        self.assertEqual((p.statut, resa.statut), ('a_rembourser', 'annulee'))  # jamais « ressuscitée »
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get('/api/admin/remboursements/').data[0]['reference'], 'SMTARD')
        self.assertEqual(self.client.post(f'/api/admin/{p.pk}/marquer-rembourse/', {}, format='json').status_code, 400)
        r = self.client.post(f'/api/admin/{p.pk}/marquer-rembourse/', {'reference': 'TMN-998877'}, format='json')
        self.assertEqual(r.status_code, 200)
        p.refresh_from_db()
        self.assertEqual((p.statut, p.reference_remboursement), ('rembourse', 'TMN-998877'))

    # ── Codes à 4 chiffres ──
    def test_code_limite_a_cinq_essais(self):
        from commerce.views import code_correct
        from rest_framework.exceptions import Throttled
        for _ in range(5):
            self.assertFalse(code_correct('livraison:1', '1234', '0000'))
        with self.assertRaises(Throttled):
            code_correct('livraison:1', '1234', '1234')  # même le bon code est bloqué après 5 erreurs
        self.assertTrue(code_correct('livraison:2', '1234', ' 1234 '))


class SimulationTests(APITestCase):
    def test_simulation_interdite_en_production(self):
        import importlib
        from django.core.exceptions import ImproperlyConfigured
        import service_market.settings as reglages
        with mock.patch.dict('os.environ', {'SIMULATE_PAYMENTS': 'True', 'DEBUG': 'False', 'SECRET_KEY': 'x' * 50}):
            with self.assertRaises(ImproperlyConfigured):
                importlib.reload(reglages)
        importlib.reload(reglages)  # remise en état
