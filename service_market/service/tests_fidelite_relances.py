from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from service.fidelite import points_gagnes, solde_points
from service.models import Categorie, Client, Compte, Evaluation, Notification, Paiement, Prestataire, Relance, Reservation, Service
from service.relances import MESSAGES, verifier_relances


def compte(nom, type_compte='client', **extra):
    return Compte.objects.create_user(username=nom, password='x-Str0ng-pass', type_compte=type_compte,
                                      email=f'{nom}@example.com', telephone='90' + str(abs(hash(nom)))[:6],
                                      adresse='Lomé', **extra)


class FideliteTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.cat = Categorie.objects.create(nom='Plomberie', icone='x')
        self.u = compte('cli')
        self.client_obj = Client.objects.get(user=self.u)
        self.artisans = []
        for i in range(3):
            p = Prestataire.objects.get(user=compte(f'art{i}', 'prestataire'))
            self.artisans.append(Service.objects.create(prestataire=p, nom='S', categorie=self.cat, description='d'))

    def terminer(self, service, n, avis=False):
        for _ in range(n):
            Reservation.objects.create(client=self.client_obj, service=service, montant=1000, statut='terminee',
                                       evaluation=Evaluation.objects.create(note=5, commentaire='ok') if avis else None)

    def test_points_plafonnes_par_artisan(self):
        self.terminer(self.artisans[0], 6)  # un même artisan : 3 réservations comptées au maximum
        self.assertEqual(points_gagnes(self.client_obj), 30)
        self.terminer(self.artisans[1], 1, avis=True)
        self.assertEqual(points_gagnes(self.client_obj), 30 + 10 + 5)

    def test_reserve_aux_clients(self):
        prest = Compte.objects.get(username='art0')
        self.client.force_authenticate(prest)
        self.assertEqual(self.client.get('/api/fidelite/mes-points/').status_code, 403)
        self.client.force_authenticate(self.u)
        r = self.client.get('/api/fidelite/mes-points/')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data['disponible'])
        self.assertEqual(len(r.data['recompenses']), 3)

    @override_settings(SIMULATE_PAYMENTS=True)
    def test_reduction_formule_plus(self):
        self.client.force_authenticate(self.u)
        corps = {'plan': 'drive', 'phone_number': '90000000', 'network': 'tmoney', 'recompense': 'plus_20'}
        self.assertEqual(self.client.post('/api/comptes/souscrire_abonnement_client/', corps, format='json').status_code, 400)
        for s in self.artisans:
            self.terminer(s, 2)  # 6 × 10 = 60 points
        r = self.client.post('/api/comptes/souscrire_abonnement_client/', corps, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(int(Paiement.objects.get(client=self.client_obj).montant_total), 1200)
        self.client_obj.refresh_from_db()
        self.assertEqual((self.client_obj.type_abonnement, solde_points(self.client_obj)), ('drive', 10))

    def test_formule_offerte_sans_paiement(self):
        for s in self.artisans:
            self.terminer(s, 3, avis=True)  # 9 × 15 = 135
        self.terminer(Service.objects.create(prestataire=self.artisans[0].prestataire, nom='T', categorie=self.cat, description='d'), 0)
        self.client_obj.points_utilises = 0
        self.client_obj.save()
        # 135 < 180 : refusé
        self.client.force_authenticate(self.u)
        corps = {'plan': 'drive', 'recompense': 'plus_offerte'}
        self.assertEqual(self.client.post('/api/comptes/souscrire_abonnement_client/', corps, format='json').status_code, 400)
        # Un autre artisan apporte les points manquants
        p = Prestataire.objects.get(user=compte('art9', 'prestataire'))
        self.terminer(Service.objects.create(prestataire=p, nom='S', categorie=self.cat, description='d'), 3, avis=True)
        r = self.client.post('/api/comptes/souscrire_abonnement_client/', corps, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertFalse(Paiement.objects.exists())
        self.client_obj.refresh_from_db()
        self.assertEqual(self.client_obj.type_abonnement, 'drive')
        self.assertEqual(self.client_obj.points_utilises, 180)


class RelancesTests(APITestCase):
    def setUp(self):
        cache.clear()

    def test_un_seul_rappel_a_la_fois(self):
        u = compte('nouveau')
        self.assertEqual(verifier_relances(u), 'telephone')
        self.assertEqual(Notification.objects.get(user=u).message, MESSAGES['telephone'])
        # Tout de suite après : rien (vérification limitée et un rappel au plus tous les 2 jours)
        self.assertIsNone(verifier_relances(u, forcer=True))
        # Deux jours plus tard : le rappel suivant, pas le même
        Relance.objects.filter(user=u).update(envoyee_le=Relance.objects.get(user=u).envoyee_le.replace(year=2020))
        self.assertEqual(verifier_relances(u, forcer=True), 'profil_photo')

    def test_prestataire_sans_service(self):
        u = compte('artisan', 'prestataire', telephone_verifie=True)
        self.assertEqual(verifier_relances(u), 'prest_service')

    def test_rien_si_profil_complet(self):
        u = compte('complet', telephone_verifie=True, photo_profil='profiles/x.jpg')
        self.assertIsNone(verifier_relances(u))


class ConfidentialiteTests(APITestCase):
    def setUp(self):
        cache.clear()
        cat = Categorie.objects.create(nom='Plomberie', icone='x')
        self.u = compte('cli3')
        self.p = compte('art3', 'prestataire')
        service = Service.objects.create(prestataire=Prestataire.objects.get(user=self.p), nom='S', categorie=cat, description='d')
        self.resa = Reservation.objects.create(client=Client.objects.get(user=self.u), service=service, montant=1000,
                                               statut='en_attente_paiement')

    def test_donnees_de_l_autre_partie(self):
        self.client.force_authenticate(self.u)
        prest = self.client.get(f'/api/reservations/{self.resa.id}/').data['service']['prestataire']['user']
        # Avant confirmation : identité publique seulement
        for champ in ('email', 'telephone', 'adresse', 'is_staff', 'is_active'):
            self.assertNotIn(champ, prest)
        self.resa.statut = 'confirmee'
        self.resa.save()
        prest = self.client.get(f'/api/reservations/{self.resa.id}/').data['service']['prestataire']['user']
        self.assertEqual(prest['telephone'], self.p.telephone)
        self.assertNotIn('email', prest)

    def test_compte_d_un_autre_introuvable(self):
        self.client.force_authenticate(self.u)
        self.assertEqual(self.client.get(f'/api/comptes/{self.p.id}/').status_code, 404)
        self.assertEqual(self.client.get('/api/comptes/me/').status_code, 200)

    def test_tarif_des_courses(self):
        from commerce.tarifs import detail_prix, prix_course
        self.assertEqual(prix_course(0.3), 500)            # minimum
        self.assertEqual(detail_prix(5 / 1.3)['total'], 800)  # 300 + 5 km × 100
        self.assertEqual(prix_course(10 / 1.3), 1300)       # 300 + 10 km × 100
