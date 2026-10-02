from django.core.cache import cache
from rest_framework.test import APITestCase

from service.models import Compte

from .models import Boutique, Commande, Course, Livreur, Produit
from .tarifs import prix_course

from service.tests_devis_sms import image


def dossier_livreur():
    return {'immatriculation': 'TG-9', 'piece_identite_recto': image(), 'piece_identite_verso': image(),
            'selfie': image(), 'permis_conduire': image(), 'photo_vehicule': image(), 'photo_plaque': image()}

LOME = {'latitude': '6.137800', 'longitude': '1.212500'}
BE = {'latitude': '6.150000', 'longitude': '1.240000'}


def compte(nom, type_compte='client'):
    return Compte.objects.create_user(username=nom, password='x-Str0ng-pass', type_compte=type_compte,
                                      email=f'{nom}@example.com', telephone='90' + str(abs(hash(nom)))[:6], adresse='Lomé')


class CommerceTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.vendeur = compte('vendeur')
        self.client_u = compte('acheteur')
        self.boutique = Boutique.objects.create(proprietaire=self.vendeur, nom='Quinca Bè', telephone='90111111',
                                                adresse='Bè', **LOME)
        self.ciment = Produit.objects.create(boutique=self.boutique, nom='Ciment CIMTOGO 50 kg', categorie='ciment',
                                             prix=5000, unite='sac', stock=10)

    def commander(self, **extra):
        self.client.force_authenticate(self.client_u)
        data = {'boutique': self.boutique.id, 'lignes': [{'produit': self.ciment.id, 'quantite': 2}]}
        data.update(extra)
        return self.client.post('/api/commerce/commandes/', data, format='json')

    def test_catalogue_public_trie_par_distance(self):
        r = self.client.get('/api/commerce/produits/', {'lat': BE['latitude'], 'lng': BE['longitude']})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data[0]['nom'], 'Ciment CIMTOGO 50 kg')
        self.assertIsNotNone(r.data[0]['distance_km'])

    def test_categories_libres_et_regroupees(self):
        self.client.force_authenticate(self.vendeur)
        for nom, rayon in (('Chargeur USB', '  téléphonie '), ('Écouteurs', 'Téléphonie')):
            r = self.client.post('/api/commerce/produits/', {'nom': nom, 'prix': 2000, 'categorie': rayon}, format='json')
            self.assertEqual(r.status_code, 201, r.data)
            self.assertEqual(r.data['categorie_label'], 'Téléphonie')
        self.client.force_authenticate(None)
        r = self.client.get('/api/commerce/produits/categories/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data[0], {'valeur': 'Téléphonie', 'label': 'Téléphonie', 'nombre': 2})
        self.assertIn('ciment', [c['valeur'] for c in r.data])
        r = self.client.get('/api/commerce/produits/', {'categorie': 'téléphonie'})
        self.assertEqual(len(r.data), 2)

    def test_assistant_recoit_la_conversation_et_les_resultats(self):
        from unittest import mock
        from service.views_split.misc import historique_conversation, resultats_pertinents
        historique = historique_conversation([{'role': 'assistant', 'content': 'Bonjour'},
                                              {'role': 'user', 'content': 'Je construis une maison'},
                                              {'role': 'systeme', 'content': 'ignoré'}])
        self.assertEqual(historique, [{'role': 'user', 'content': 'Je construis une maison'}])
        self.assertIn('Ciment CIMTOGO', resultats_pertinents('Où trouver du ciment ?', historique))
        # Sans modèle joignable : réponse de secours, jamais d'erreur
        self.client.force_authenticate(self.client_u)
        with mock.patch('service.views_split.misc.requests.post', side_effect=ConnectionError):
            r = self.client.post('/api/chatbot/', {'message': 'Un plombier ?', 'historique': historique, 'langue': 'fr'},
                                 format='json')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data['reply'])
        self.assertNotIn('difficulté technique', r.data['reply'])

    def test_courses_filtrees_par_statut(self):
        self.client.force_authenticate(self.client_u)
        Course.objects.create(demandeur=self.client_u, type='course', description='Colis', statut='livree',
                              latitude_depart=6.1, longitude_depart=1.2, latitude_arrivee=6.2, longitude_arrivee=1.3,
                              distance_km=2, prix=prix_course(2))
        self.assertEqual(len(self.client.get('/api/commerce/courses/', {'statut': 'livree'}).data), 1)
        self.assertEqual(len(self.client.get('/api/commerce/courses/', {'statut': 'acceptee,recuperee'}).data), 0)

    def test_total_calcule_par_le_serveur(self):
        r = self.commander(total_produits=1)
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['total_produits'], 10000)
        self.assertIsNotNone(r.data['code_retrait'])

    def test_stock_insuffisant(self):
        self.client.force_authenticate(self.client_u)
        r = self.client.post('/api/commerce/commandes/', {'boutique': self.boutique.id,
                             'lignes': [{'produit': self.ciment.id, 'quantite': 50}]}, format='json')
        self.assertEqual(r.status_code, 400)

    def test_seul_le_proprietaire_modifie_ses_produits(self):
        self.client.force_authenticate(self.client_u)
        r = self.client.patch(f'/api/commerce/produits/{self.ciment.id}/', {'prix': 1}, format='json')
        self.assertEqual(r.status_code, 404)
        self.ciment.refresh_from_db()
        self.assertEqual(self.ciment.prix, 5000)

    def test_client_ne_peut_pas_confirmer(self):
        cmd = self.commander().data
        r = self.client.post(f"/api/commerce/commandes/{cmd['id']}/confirmer/")
        self.assertEqual(r.status_code, 403)

    def test_parcours_retrait(self):
        cmd = self.commander().data
        self.client.force_authenticate(self.vendeur)
        self.assertIsNone(self.client.get(f"/api/commerce/commandes/{cmd['id']}/").data['code_retrait'])
        self.assertEqual(self.client.post(f"/api/commerce/commandes/{cmd['id']}/confirmer/").status_code, 200)
        self.ciment.refresh_from_db()
        self.assertEqual(self.ciment.stock, 8)
        self.client.post(f"/api/commerce/commandes/{cmd['id']}/prete/")
        self.assertEqual(self.client.post(f"/api/commerce/commandes/{cmd['id']}/remettre/", {'code': '99999'}).status_code, 400)
        r = self.client.post(f"/api/commerce/commandes/{cmd['id']}/remettre/", {'code': cmd['code_retrait']})
        self.assertEqual(r.data['statut'], 'terminee')
        # Un client peut tenir une boutique : 6 % des produits (Essentiel), prélevés sur son portefeuille
        self.vendeur.refresh_from_db()
        self.assertEqual((self.vendeur.type_compte, int(self.vendeur.solde)), ('client', -600))
        self.assertEqual(Commande.objects.get(pk=cmd['id']).commission, 600)

    def test_parcours_livraison_avec_zemidjan(self):
        cmd = self.commander(mode='livraison', adresse_livraison='Chantier', **BE).data
        self.assertGreater(cmd['frais_livraison'], 0)
        self.client.force_authenticate(self.vendeur)
        self.client.post(f"/api/commerce/commandes/{cmd['id']}/confirmer/")
        self.client.post(f"/api/commerce/commandes/{cmd['id']}/prete/")
        course = Course.objects.get(commande_id=cmd['id'])

        zem = compte('zem')
        livreur = Livreur.objects.create(compte=zem, immatriculation='TG-1234', **LOME)
        self.client.force_authenticate(zem)
        self.assertEqual(self.client.post(f'/api/commerce/courses/{course.id}/accepter/').status_code, 403)
        livreur.statut = 'valide'
        livreur.save()
        dispo = self.client.get('/api/commerce/courses/disponibles/').data
        self.assertEqual([c['id'] for c in dispo], [course.id])
        self.assertIsNone(dispo[0]['code_livraison'])  # le livreur ne connaît jamais le code
        r = self.client.post(f'/api/commerce/courses/{course.id}/accepter/')
        self.assertEqual(r.status_code, 200)
        # Le livreur attribué voit le numéro du destinataire (le client), pas avant
        self.assertEqual(r.data['telephone_destinataire'], self.client_u.telephone)
        self.assertIsNone(dispo[0].get('telephone_destinataire'))
        # Le livreur ne peut pas déclarer seul la récupération d'une commande : la boutique vérifie son code
        self.assertEqual(self.client.post(f'/api/commerce/courses/{course.id}/recuperer/').status_code, 400)
        code_livreur = r.data['code_recuperation']
        self.assertIsNotNone(code_livreur)
        self.client.force_authenticate(self.vendeur)
        self.assertEqual(self.client.post(f"/api/commerce/commandes/{cmd['id']}/remettre-livreur/", {'code': 'xxxx'}).status_code, 400)
        self.assertEqual(self.client.post(f"/api/commerce/commandes/{cmd['id']}/remettre-livreur/", {'code': code_livreur}).status_code, 200)
        self.client.force_authenticate(zem)
        self.assertEqual(self.client.post(f'/api/commerce/courses/{course.id}/livrer/', {'code': 'xxxx'}).status_code, 400)
        r = self.client.post(f'/api/commerce/courses/{course.id}/livrer/', {'code': course.code_livraison})
        self.assertEqual(r.data['statut'], 'livree')
        self.assertEqual(Commande.objects.get(pk=cmd['id']).statut, 'terminee')
        # Le livreur (un client) garde 85 % : 15 % pris sur son portefeuille ; la boutique paie 6 %
        zem.refresh_from_db()
        self.assertEqual(int(zem.solde), -round(course.prix * 15 / 100))
        self.vendeur.refresh_from_db()
        self.assertEqual(int(self.vendeur.solde), -600)

    def test_bon_de_livraison_du_client(self):
        from service.models import Client
        Client.objects.filter(user=self.client_u).update(credit_livraison=500)
        cmd = self.commander(mode='livraison', adresse_livraison='Chantier', **BE).data
        self.assertEqual(cmd['remise_livraison'], 500)
        self.assertEqual(cmd['total'], 10000 + cmd['frais_livraison'] - 500)
        # Commande annulée : le bon est rendu
        self.client.post(f"/api/commerce/commandes/{cmd['id']}/annuler/")
        self.assertEqual(Client.objects.get(user=self.client_u).credit_livraison, 500)

    def test_limite_de_produits_selon_la_formule(self):
        self.client.force_authenticate(self.vendeur)
        codes = [self.client.post('/api/commerce/produits/', {'nom': f'P{i}', 'prix': 100}, format='json').status_code
                 for i in range(10)]
        self.assertEqual(codes, [201] * 9 + [400])  # 10 produits en Essentiel (le ciment compte)

    def test_course_libre_prix_serveur(self):
        self.client.force_authenticate(self.client_u)
        r = self.client.post('/api/commerce/courses/', {
            'description': 'Récupérer un robinet chez le fournisseur', 'prix': 1,
            'latitude_depart': LOME['latitude'], 'longitude_depart': LOME['longitude'],
            'latitude_arrivee': BE['latitude'], 'longitude_arrivee': BE['longitude']}, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['prix'], prix_course(float(r.data['distance_km'])))
        self.assertIsNotNone(r.data['code_livraison'])
        mes = self.client.get('/api/commerce/courses/', {'role': 'demandeur'}).data
        self.assertEqual([c['id'] for c in (mes['results'] if isinstance(mes, dict) else mes)], [r.data['id']])

    def test_mes_achats_ne_melange_pas_les_commandes_recues(self):
        self.commander()
        self.client.force_authenticate(self.vendeur)
        achats = self.client.get('/api/commerce/commandes/', {'role': 'client'}).data
        recues = self.client.get('/api/commerce/commandes/', {'role': 'boutique'}).data
        nb = lambda d: len(d['results'] if isinstance(d, dict) else d)
        self.assertEqual((nb(achats), nb(recues)), (0, 1))

    def test_livreur_non_valide_ne_peut_pas_se_rendre_disponible(self):
        zem = compte('zem2')
        self.client.force_authenticate(zem)
        # Dossier complet obligatoire : pièce d'identité, selfie avec geste, permis, véhicule, plaque
        r = self.client.post('/api/commerce/livreurs/moi/', {'immatriculation': 'TG-9', 'piece_identite_recto': image(),
                                                             'piece_identite_verso': image()}, format='multipart')
        self.assertEqual(r.status_code, 400)
        self.assertIn('selfie', r.data['error'])
        # Selfie sans défi demandé (ou expiré) : refusé
        r = self.client.post('/api/commerce/livreurs/moi/', dossier_livreur(), format='multipart')
        self.assertEqual(r.status_code, 400)
        defi = self.client.get('/api/comptes/kyc-defi/').data['defi']
        r = self.client.post('/api/commerce/livreurs/moi/', dossier_livreur(), format='multipart')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertTrue(r.data['livreur']['documents_envoyes'])
        self.assertNotIn('documents', r.data['livreur'])  # photos jamais renvoyées hors administration
        self.assertEqual(Livreur.objects.get(compte=zem).selfie_defi, defi)
        r = self.client.patch('/api/commerce/livreurs/moi/', {'disponible': True}, format='json')
        self.assertEqual(r.status_code, 403)

    def test_admin_verifie_les_livreurs(self):
        zem = compte('zem3')
        livreur = Livreur.objects.create(compte=zem, immatriculation='TG-3')
        admin = compte('adm')
        admin.is_staff = True
        admin.save()
        self.client.force_authenticate(zem)
        self.assertEqual(self.client.get('/api/admin/livreurs/').status_code, 403)
        self.client.force_authenticate(admin)
        # Sans documents : validation impossible
        self.assertEqual(self.client.post(f'/api/admin/{livreur.id}/valider-livreur/').status_code, 400)
        self.client.post(f'/api/admin/{livreur.id}/rejeter-livreur/', {'motif': 'Photo floue'}, format='json')
        livreur.refresh_from_db()
        self.assertEqual((livreur.statut, livreur.motif_refus), ('refuse', 'Photo floue'))
        # Nouvel envoi du dossier complet : repasse en attente, puis validation
        self.client.force_authenticate(zem)
        self.client.get('/api/comptes/kyc-defi/')
        corps = dossier_livreur()
        corps.pop('immatriculation')
        self.client.patch('/api/commerce/livreurs/moi/', corps, format='multipart')
        livreur.refresh_from_db()
        self.assertEqual(livreur.statut, 'en_attente')
        self.client.force_authenticate(admin)
        liste = self.client.get('/api/admin/livreurs/', {'statut': 'en_attente'}).data
        self.assertTrue(all(d['url'] for d in liste[0]['documents']))
        self.assertEqual(self.client.post(f'/api/admin/{livreur.id}/valider-livreur/').status_code, 200)

    def test_reference_ne_revele_pas_le_numero(self):
        cmd = self.commander().data
        self.assertTrue(cmd['reference'].startswith('CMD-'))
        self.assertNotIn(str(cmd['id']), cmd['reference'][4:] if len(str(cmd['id'])) > 2 else '')
