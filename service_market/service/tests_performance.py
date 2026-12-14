"""Audit backend (performances et cohérence) : failles corrigées, nombre de requêtes SQL
constant par réponse, litiges cohérents, réponses complètes après écriture."""
from django.core.cache import cache
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITestCase

from commerce.models import Boutique, Commande, LigneCommande, Produit
from service.models import (
    Atelier, Categorie, Client, Compte, Evaluation, Favori, Notification, Paiement, Prestataire, Reservation,
    Service,
)
from service.tests_audit import compte


class SecuriteComptesTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = compte('ama')

    def test_creation_generique_de_compte_refusee(self):
        r = self.client.post('/api/comptes/', {'username': 'pirate', 'password': 'x', 'is_staff': True,
                                               'solde': 1000000}, format='json')
        self.assertIn(r.status_code, (401, 403, 405))
        self.assertFalse(Compte.objects.filter(username='pirate').exists())
        self.client.force_authenticate(self.user)
        r = self.client.post('/api/comptes/', {'username': 'pirate', 'is_staff': True}, format='json')
        self.assertEqual(r.status_code, 405)
        self.assertFalse(Compte.objects.filter(username='pirate').exists())

    def test_champs_sensibles_non_modifiables(self):
        self.client.force_authenticate(self.user)
        r = self.client.patch('/api/comptes/me/', {'is_staff': True, 'solde': 999999, 'formule': 'entreprise',
                                                   'telephone_verifie': True, 'first_name': 'Ama'}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, 'Ama')
        self.assertFalse(self.user.is_staff)
        self.assertEqual(float(self.user.solde or 0), 0)
        self.assertNotEqual(self.user.formule, 'entreprise')

    def test_changement_de_telephone_annule_la_verification_sans_relecture(self):
        Compte.objects.filter(pk=self.user.pk).update(telephone_verifie=True)
        u = Compte.objects.get(pk=self.user.pk)
        u.telephone = '91000000'
        with CaptureQueriesContext(connection) as requetes:
            u.save()
        self.assertFalse(Compte.objects.get(pk=u.pk).telephone_verifie)
        # Un UPDATE, sans SELECT de l'ancien numéro ni get_or_create du profil
        self.assertEqual([q['sql'].split()[0] for q in requetes.captured_queries], ['UPDATE'])


class RequetesConstantesTests(APITestCase):
    """Le nombre de requêtes d'une liste ne dépend pas du nombre d'éléments (pas de N+1)."""

    def setUp(self):
        cache.clear()
        self.cat = Categorie.objects.create(nom='Plomberie', icone='x')
        self.u_cli = compte('client')
        self.cli = Client.objects.get(user=self.u_cli)
        self.u_art = compte('artisan', 'prestataire')

    def _ajouter(self, n, prefixe):
        for i in range(n):
            u = compte(f'{prefixe}{i}', 'prestataire')
            p = Prestataire.objects.get(user=u)
            Atelier.objects.create(prestataire=p, nom='A', adresse='Lomé', latitude=6.13, longitude=1.21)
            s = Service.objects.create(prestataire=p, nom=f'S{i}', categorie=self.cat, description='d')
            ev = Evaluation.objects.create(note=5, commentaire='bien')
            Reservation.objects.create(client=self.cli, service=s, montant=1000, statut='terminee', evaluation=ev)

    def _compter(self, faire):
        with CaptureQueriesContext(connection) as requetes:
            r = faire()
        self.assertEqual(r.status_code, 200, getattr(r, 'data', None))
        return len(requetes.captured_queries)

    def test_listes_publiques_et_reservations(self):
        appels = [
            lambda: self.client.get('/api/services/'),
            lambda: self.client.get('/api/prestataires/'),
            lambda: self.client.get('/api/evaluations/'),
            lambda: self.client.get('/api/ateliers/'),
        ]
        self._ajouter(2, 'a')
        avant = [self._compter(f) for f in appels]
        self.client.force_authenticate(self.u_cli)
        avant_resa = self._compter(lambda: self.client.get('/api/reservations/'))
        avant_fav = self._compter(lambda: self.client.get('/api/favoris/'))
        self.client.force_authenticate(None)

        self._ajouter(6, 'b')
        apres = [self._compter(f) for f in appels]
        self.assertEqual(avant, apres)
        self.client.force_authenticate(self.u_cli)
        self.assertEqual(avant_resa, self._compter(lambda: self.client.get('/api/reservations/')))
        self.assertEqual(avant_fav, self._compter(lambda: self.client.get('/api/favoris/')))

    def test_statistiques_et_badges_justes(self):
        self._ajouter(1, 'c')
        r = self.client.get('/api/prestataires/')
        fiche = next(p for p in r.data if p['reservations_count'] == 1)
        self.assertEqual((fiche['services_count'], fiche['note_moyenne']), (1, 5.0))


class CoherenceMetierTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.cat = Categorie.objects.create(nom='Plomberie', icone='x')
        self.u_art = compte('artisan', 'prestataire')
        self.art = Prestataire.objects.get(user=self.u_art)
        self.u_cli = compte('client')
        self.cli = Client.objects.get(user=self.u_cli)
        self.service = Service.objects.create(prestataire=self.art, nom='Fuite', categorie=self.cat, description='d')
        self.admin = compte('admin', is_staff=True)

    def _litige(self, methode='mobile_money'):
        resa = Reservation.objects.create(client=self.cli, service=self.service, montant=10000, statut='en_litige',
                                          moyen_paiement='Mobile Money')
        p = Paiement.objects.create(reservation=resa, montant_total=10000, montant_prestataire=9000,
                                    montant_frais=1000, statut='confirme', methode=methode, transaction_ref=f'L{resa.pk}')
        resa.paiement = p
        resa.save(update_fields=['paiement'])
        return resa, p

    def test_remboursement_suivi_et_non_echoue(self):
        resa, p = self._litige()
        self.client.force_authenticate(self.admin)
        r = self.client.post(f'/api/reservations/{resa.pk}/resoudre-litige/', {'action': 'rembourser_client'}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['statut'], 'annulee')
        p.refresh_from_db()
        self.assertEqual(p.statut, 'a_rembourser')  # visible dans « Remboursements » (avant : 'echoue')

    def test_liberation_admin_unique_et_paiement_confirme_requis(self):
        resa, p = self._litige()
        self.client.force_authenticate(self.admin)
        r = self.client.post(f'/api/admin/{resa.pk}/resoudre-litige-liberer/', format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.u_art.refresh_from_db()
        solde = float(self.u_art.solde)
        self.assertGreater(solde, 0)
        # Second appel : plus en litige, aucun double crédit
        r = self.client.post(f'/api/admin/{resa.pk}/resoudre-litige-liberer/', format='json')
        self.assertEqual(r.status_code, 404)
        self.u_art.refresh_from_db()
        self.assertEqual(float(self.u_art.solde), solde)

        # Paiement jamais confirmé : rien n'est crédité
        resa2, p2 = self._litige()
        Paiement.objects.filter(pk=p2.pk).update(statut='pending')
        self.client.post(f'/api/admin/{resa2.pk}/resoudre-litige-liberer/', format='json')
        self.u_art.refresh_from_db()
        self.assertEqual(float(self.u_art.solde), solde)

    def test_transition_renvoie_la_reservation_complete(self):
        resa = Reservation.objects.create(client=self.cli, service=self.service, montant=0, statut='en_attente')
        self.client.force_authenticate(self.u_art)
        r = self.client.post(f'/api/reservations/{resa.pk}/confirmer/')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual((r.data['id'], r.data['statut']), (resa.pk, 'confirmee'))
        self.assertEqual(r.data['service']['nom'], 'Fuite')  # l'application n'a pas à relire la réservation

    def test_reserver_valide_les_donnees(self):
        self.client.force_authenticate(self.u_cli)
        url = '/api/reservations/reserver/'
        self.assertEqual(self.client.post(url, {'service_id': self.service.pk, 'latitude': 'abc'}, format='json').status_code, 400)
        self.assertEqual(self.client.post(url, {'service_id': self.service.pk, 'date_debut': 'demain'}, format='json').status_code, 400)
        self.assertEqual(self.client.post(url, {'service_id': 999999}, format='json').status_code, 404)
        r = self.client.post(url, {'service_id': self.service.pk, 'latitude': 6.13, 'longitude': 1.21}, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        # Une seule notification au prestataire (avant : un second push en double)
        self.assertEqual(Notification.objects.filter(user=self.u_art, type='reservation').count(), 1)

    def test_evaluation_suppression_par_son_auteur(self):
        ev = Evaluation.objects.create(note=4, commentaire='ok')
        Reservation.objects.create(client=self.cli, service=self.service, montant=1000, statut='terminee', evaluation=ev)
        self.client.force_authenticate(self.u_art)
        self.assertEqual(self.client.delete(f'/api/evaluations/{ev.pk}/').status_code, 403)
        self.assertEqual(self.client.patch(f'/api/evaluations/{ev.pk}/', {'note': 1}, format='json').status_code, 405)
        self.client.force_authenticate(self.u_cli)
        self.assertEqual(self.client.delete(f'/api/evaluations/{ev.pk}/').status_code, 204)  # avant : erreur 500

    def test_favori_en_double_et_bascule(self):
        self.client.force_authenticate(self.u_cli)
        self.assertEqual(self.client.post('/api/favoris/', {'prestataire': self.art.pk}, format='json').status_code, 201)
        self.assertEqual(self.client.post('/api/favoris/', {'prestataire': self.art.pk}, format='json').status_code, 400)
        r = self.client.post('/api/favoris/toggle/', {'prestataire': self.art.pk}, format='json')
        self.assertEqual(r.data['status'], 'removed')
        r = self.client.post('/api/favoris/toggle/', {'prestataire': self.art.pk}, format='json')
        self.assertEqual(r.data['status'], 'added')
        self.assertEqual(Favori.objects.filter(client=self.cli).count(), 1)

    def test_suppression_admin_anonymise(self):
        resa = Reservation.objects.create(client=self.cli, service=self.service, montant=1000, statut='terminee')
        self.client.force_authenticate(self.admin)
        r = self.client.delete(f'/api/admin/delete-user/?id={self.u_cli.pk}')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertTrue(Reservation.objects.filter(pk=resa.pk).exists())  # historique conservé
        self.u_cli.refresh_from_db()
        self.assertFalse(self.u_cli.is_active)

    def test_stock_intact_si_un_produit_manque(self):
        vendeur = compte('vendeur')
        b = Boutique.objects.create(proprietaire=vendeur, nom='B', telephone='90111111', adresse='Bè')
        p1 = Produit.objects.create(boutique=b, nom='Ciment', categorie='ciment', prix=5000, unite='sac', stock=10)
        p2 = Produit.objects.create(boutique=b, nom='Fer', categorie='fer', prix=3000, unite='barre', stock=1)
        cmd = Commande.objects.create(client=self.u_cli, boutique=b, total_produits=0)
        LigneCommande.objects.create(commande=cmd, produit=p1, nom_produit='Ciment', prix_unitaire=5000, quantite=2)
        LigneCommande.objects.create(commande=cmd, produit=p2, nom_produit='Fer', prix_unitaire=3000, quantite=5)
        self.client.force_authenticate(vendeur)
        r = self.client.post(f'/api/commerce/commandes/{cmd.pk}/confirmer/')
        self.assertEqual(r.status_code, 400)
        p1.refresh_from_db()
        self.assertEqual(p1.stock, 10)  # avant : 8 (stock perdu pour une commande refusée)
