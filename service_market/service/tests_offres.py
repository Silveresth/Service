"""Offre commerciale (offres.py) : formules au niveau du compte, limites, commissions,
portefeuille, entreprises et gros travaux."""
from decimal import Decimal

from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from service import offres
from service.models import Administrateur, Categorie, Client, Compte, DemandeDevis, Prestataire, Reservation, Service
from service.views_split.helpers import liberer_fonds_escrow


def compte(nom, type_compte='client', **extra):
    return Compte.objects.create_user(username=nom, password='x-Str0ng-pass', type_compte=type_compte,
                                      email=f'{nom}@example.com', telephone='90' + str(abs(hash(nom)))[:6],
                                      adresse='Lomé', **extra)


class OffresTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.cat = Categorie.objects.create(nom='Plomberie', icone='x')
        self.u_art = compte('artisan', 'prestataire')
        self.art = Prestataire.objects.get(user=self.u_art)
        self.u_cli = compte('client')
        self.cli = Client.objects.get(user=self.u_cli)
        Administrateur.objects.get_or_create(user=compte('admin', is_staff=True))

    def publier(self, n=1):
        self.client.force_authenticate(self.u_art)
        return [self.client.post('/api/services/', {'nom': f'S{i}', 'categorie': self.cat.id, 'description': 'd', 'prix': 5000},
                                 format='json') for i in range(n)]

    def test_offre_publique(self):
        r = self.client.get('/api/offres/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual([f['code'] for f in r.data['formules']], ['gratuit', 'pro', 'entreprise'])
        self.assertEqual(r.data['commission_course'], 15)

    def test_limite_de_services_selon_la_formule(self):
        reponses = self.publier(3)
        self.assertEqual([r.status_code for r in reponses], [201, 201, 400])
        self.assertIn('Essentiel', str(reponses[2].data))

    def test_formule_pro_payee_avec_le_portefeuille(self):
        self.client.force_authenticate(self.u_art)
        corps = {'formule': 'pro', 'duree': 'semaine'}
        self.assertEqual(self.client.post('/api/formule/souscrire/', corps, format='json').status_code, 400)  # 0 F
        Compte.objects.filter(pk=self.u_art.pk).update(solde=1500)
        r = self.client.post('/api/formule/souscrire/', corps, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual((r.data['formule'], r.data['solde']), ('pro', 500.0))
        self.assertEqual(offres.taux_services(self.u_art), 0.08)
        self.assertEqual(Administrateur.objects.get().solde, Decimal('1000'))
        # Une formule payante ne se change pas avant son terme (même pour une entreprise vérifiée)
        Compte.objects.filter(pk=self.u_art.pk).update(entreprise_statut='verifiee')
        self.u_art.refresh_from_db()
        self.assertIn('active', offres.peut_souscrire(self.u_art, 'entreprise') or '')

    def test_entreprise_reservee_aux_societes_verifiees(self):
        self.assertIn('RCCM', offres.peut_souscrire(self.u_art, 'entreprise'))
        self.client.force_authenticate(self.u_art)
        r = self.client.post('/api/formule/entreprise/', {'raison_sociale': 'BTP Lomé', 'rccm': 'TG-LOM-2024-B-123',
                                                           'nif': '1000123456'}, format='json')
        self.assertEqual(r.status_code, 400)  # photo du RCCM manquante
        Compte.objects.filter(pk=self.u_art.pk).update(entreprise_statut='en_cours', raison_sociale='BTP Lomé')
        admin = Compte.objects.get(username='admin')
        self.client.force_authenticate(admin)
        self.assertEqual(self.client.post(f'/api/admin/{self.u_art.pk}/valider-entreprise/').status_code, 200)
        self.u_art.refresh_from_db()
        self.assertIsNone(offres.peut_souscrire(self.u_art, 'entreprise'))

    def test_commission_especes_et_portefeuille_bloque(self):
        service = Service.objects.create(prestataire=self.art, nom='Fuite', categorie=self.cat, description='d')
        for _ in range(3):  # 3 × 10 000 F en espèces → 3 × 1 000 F de commission
            resa = Reservation.objects.create(client=self.cli, service=service, montant=10000, statut='terminee',
                                              moyen_paiement='cash')
            liberer_fonds_escrow(resa)
        self.u_art.refresh_from_db()
        self.assertEqual(self.u_art.solde, Decimal('-3000'))
        nouvelle = Reservation.objects.create(client=self.cli, service=service, montant=0, statut='en_attente')
        self.client.force_authenticate(self.u_art)
        r = self.client.post(f'/api/reservations/{nouvelle.id}/confirmer/')
        self.assertEqual(r.status_code, 403)
        self.assertIn('Rechargez', str(r.data))

    @override_settings(SIMULATE_PAYMENTS=True)
    def test_recharge_pour_tout_compte(self):
        self.client.force_authenticate(self.u_cli)  # un client (boutique / livreur) a aussi un portefeuille
        r = self.client.post('/api/paiement/recharge/initier/', {'montant': 2000, 'phone_number': '90000000',
                                                                 'network': 'tmoney'}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['solde'], 2000.0)

    def test_gros_travaux_reserves_pro_et_entreprise(self):
        Service.objects.create(prestataire=self.art, nom='Fuite', categorie=self.cat, description='d')
        demande = DemandeDevis.objects.create(client=self.cli, categorie=self.cat, latitude=6.13, longitude=1.21,
                                              photo_1='devis/photos/x.jpg', gros_travaux=True)
        self.client.force_authenticate(self.u_art)
        url = f'/api/devis/{demande.id}/proposer/'
        self.assertEqual(self.client.post(url, {'montant': 900000}, format='json').status_code, 403)
        Compte.objects.filter(pk=self.u_art.pk).update(formule='pro', formule_expiration=None)
        self.u_art.refresh_from_db()
        self.client.force_authenticate(self.u_art)
        self.assertEqual(self.client.post(url, {'montant': 900000}, format='json').status_code, 201)

    def test_portefeuille_invisible_pour_l_autre_partie(self):
        service = Service.objects.create(prestataire=self.art, nom='Fuite', categorie=self.cat, description='d')
        resa = Reservation.objects.create(client=self.cli, service=service, montant=1000, statut='confirmee')
        self.client.force_authenticate(self.u_cli)
        prest = self.client.get(f'/api/reservations/{resa.id}/').data['service']['prestataire']['user']
        self.assertNotIn('solde', prest)
        self.assertIn('solde', self.client.get('/api/comptes/me/').data)
