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


class SuiteAuditTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.u = compte('cli2')
        self.cli = Client.objects.get(user=self.u)

    def test_ticket_ws_usage_unique_et_appel_lie_a_la_reservation(self):
        from service.tickets_ws import compte_du_ticket, nouveau_ticket
        self.client.force_authenticate(self.u)
        ticket = self.client.get('/api/comptes/ticket-ws/').data['ticket']
        self.assertEqual(compte_du_ticket(ticket), self.u.pk)
        self.assertIsNone(compte_du_ticket(ticket))  # rejeu refusé
        self.assertIsNone(compte_du_ticket('falsifie'))
        # Ticket d'appel : seulement pour la réservation prévue, réutilisable (reconnexion)
        appel = nouveau_ticket(self.u, 42)
        self.assertEqual(compte_du_ticket(appel, 42), self.u.pk)
        self.assertEqual(compte_du_ticket(appel, 42), self.u.pk)
        self.assertIsNone(compte_du_ticket(appel, 43))
        self.assertIsNone(compte_du_ticket(appel))
        # Réservation d'un autre : pas de ticket d'appel
        self.assertEqual(self.client.get('/api/comptes/ticket-ws/', {'reservation': 999}).status_code, 404)

    def test_releve_csv_par_periode_et_limite_au_titulaire(self):
        autre = Client.objects.get(user=compte('autre'))
        cat = Categorie.objects.create(nom='Plomberie', icone='x')
        service = Service.objects.create(prestataire=Prestataire.objects.get(user=compte('art2', 'prestataire')),
                                         nom='Fuite', categorie=cat, description='d')
        for client, ref in ((self.cli, 'MIEN'), (autre, 'AUTRE')):
            resa = Reservation.objects.create(client=client, service=service, montant=3000, statut='terminee')
            Paiement.objects.create(reservation=resa, montant_total=3000, statut='confirme', transaction_ref=ref)
        self.client.force_authenticate(self.u)
        r = self.client.get('/api/paiements/releve-pdf/', {'periode': 'mois', 'fichier': 'csv'})
        self.assertEqual(r.status_code, 200)
        contenu = b''.join(r.streaming_content).decode('utf-8')
        self.assertIn('MIEN', contenu)
        self.assertNotIn('AUTRE', contenu)  # jamais les opérations d'un autre utilisateur
        self.assertEqual(self.client.get('/api/paiements/releve-pdf/', {'du': '2026-01-01', 'au': '2027-06-01'}).status_code, 400)

    def test_documents_kyc_prives_sur_cloudinary(self):
        import cloudinary
        from service.stockage import _stockage_documents_cloudinary
        cloudinary.config(cloud_name='demo', api_key='123', api_secret='abc')
        stockage = _stockage_documents_cloudinary()
        url_privee = stockage.url('prive/kyc/identite/abc123')
        self.assertIn('/image/authenticated/s--', url_privee)  # adresse signée, type authentifié
        self.assertIn('/image/upload/', stockage.url('kyc/identite/ancien'))  # anciens documents toujours lisibles

    def test_connexion_apple(self):
        with mock.patch('jwt.PyJWKClient') as client_cles, \
                mock.patch('jwt.decode', return_value={'sub': 'apple-001', 'email': 'x@privaterelay.appleid.com',
                                                       'email_verified': 'true'}):
            client_cles.return_value.get_signing_key_from_jwt.return_value = mock.Mock(key='cle')
            r = self.client.post('/api/auth/apple/', {'identity_token': 'jeton', 'prenom': 'Ama'}, format='json')
            self.assertEqual(r.status_code, 200, r.data)
            self.assertTrue(r.data['is_new'])
            # Deuxième connexion : retrouvé par l'identifiant Apple, même sans email
            with mock.patch('jwt.decode', return_value={'sub': 'apple-001'}):
                r2 = self.client.post('/api/auth/apple/', {'identity_token': 'jeton'}, format='json')
        self.assertEqual((r2.status_code, r2.data['is_new']), (200, False))
        self.assertEqual(Compte.objects.get(apple_id='apple-001').first_name, 'Ama')
        with mock.patch('jwt.PyJWKClient', side_effect=Exception('signature')):
            self.assertEqual(self.client.post('/api/auth/apple/', {'identity_token': 'faux'}, format='json').status_code, 400)

    def test_recherche_legere_garde_accents_et_synonymes(self):
        cat = Categorie.objects.create(nom='Électricité', icone='x')
        p = Prestataire.objects.get(user=compte('elec', 'prestataire'))
        Service.objects.create(prestataire=p, nom='Installation de prises', categorie=cat, description='Câblage maison')
        r = self.client.get('/api/services/', {'search': 'electricien'})
        noms = [s['nom'] for s in (r.data['results'] if isinstance(r.data, dict) else r.data)]
        self.assertIn('Installation de prises', noms)


class SimulationTests(APITestCase):
    def test_simulation_interdite_en_production(self):
        import importlib
        from django.core.exceptions import ImproperlyConfigured
        import service_market.settings as reglages
        with mock.patch.dict('os.environ', {'SIMULATE_PAYMENTS': 'True', 'DEBUG': 'False', 'SECRET_KEY': 'x' * 50}):
            with self.assertRaises(ImproperlyConfigured):
                importlib.reload(reglages)
        importlib.reload(reglages)  # remise en état
