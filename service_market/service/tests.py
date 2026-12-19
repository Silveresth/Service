from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from service.models import Compte, Client, Prestataire, Service, Categorie, Reservation
from service.utils import reference

User = get_user_model()

class ServiceMarketAPITests(APITestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()  # compteurs de limitation de débit remis à zéro entre les tests
        # Create a category
        self.category = Categorie.objects.create(nom="Plomberie", icone="wrench")
        
        # Test client credentials
        self.client_data = {
            "username": "testclient",
            "email": "testclient@gmail.com",
            "first_name": "ClientFirstName",
            "last_name": "ClientLastName",
            "telephone": "+22890000001",
            "adresse": "Lomé, Togo",
            "password": "strongpassword123"
        }

        # Test prestataire credentials
        self.prestataire_data = {
            "username": "testprestataire",
            "email": "testprestataire@gmail.com",
            "first_name": "PrestataireFirstName",
            "last_name": "PrestataireLastName",
            "telephone": "+22890000002",
            "adresse": "Lomé, Togo",
            "password": "strongpassword123",
            "specialite": "Plomberie générale",
            "numero_flooz": "97430290",
            "numero_mix": "93354922"
        }

    def test_register_client_success(self):
        url = reverse('auth-register-client')
        response = self.client.post(url, self.client_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['username'], 'testclient')
        self.assertEqual(Compte.objects.filter(username='testclient').count(), 1)
        self.assertEqual(Client.objects.filter(user__username='testclient').count(), 1)

    def test_register_prestataire_success(self):
        url = reverse('auth-register-prestataire')
        response = self.client.post(url, self.prestataire_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['username'], 'testprestataire')
        self.assertEqual(Compte.objects.filter(username='testprestataire').count(), 1)
        self.assertEqual(Prestataire.objects.filter(user__username='testprestataire').count(), 1)

    def test_login_and_me_endpoints(self):
        # Register a client first
        self.client.post(reverse('auth-register-client'), self.client_data, format='json')

        # Login
        login_url = reverse('auth-login')
        login_data = {
            "username": "testclient",
            "password": "strongpassword123"
        }
        response = self.client.post(login_url, login_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        
        # Access 'me' endpoint with Token
        token = response.data['access']
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
        me_url = reverse('auth-me')
        response_me = self.client.get(me_url)
        self.assertEqual(response_me.status_code, status.HTTP_200_OK)
        self.assertEqual(response_me.data['username'], 'testclient')

    def test_create_service_and_reservation(self):
        # Register and login prestataire
        self.client.post(reverse('auth-register-prestataire'), self.prestataire_data, format='json')
        login_url = reverse('auth-login')
        login_data_p = {
            "username": "testprestataire",
            "password": "strongpassword123"
        }
        res_p = self.client.post(login_url, login_data_p, format='json')
        token_p = res_p.data['access']
        
        # Register and login client
        self.client.post(reverse('auth-register-client'), self.client_data, format='json')
        login_data_c = {
            "username": "testclient",
            "password": "strongpassword123"
        }
        res_c = self.client.post(login_url, login_data_c, format='json')
        token_c = res_c.data['access']

        # Create service as prestataire
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token_p)
        service_data = {
            "nom": "Réparation de fuite d'eau",
            "description": "Réparation rapide de fuites d'eau à domicile",
            "prix": 5000.0,
            "categorie_id": self.category.id
        }
        service_url = reverse('service-list')
        response_service = self.client.post(service_url, service_data, format='json')
        self.assertEqual(response_service.status_code, status.HTTP_201_CREATED)
        service_id = response_service.data['id']

        # Create reservation as client
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token_c)
        reservation_data = {
            "service_id": service_id,
            "date_debut": "2026-09-01T10:00:00Z",
            "lieu": "Quartier Adidogomé, Lomé",
            "notes": "Fuite sous l'évier de la cuisine",
            "latitude": 6.1372,
            "longitude": 1.2125,
            "montant": 5000.0
        }
        reservation_url = reverse('reservation-list')
        response_res = self.client.post(reservation_url, reservation_data, format='json')
        self.assertEqual(response_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response_res.data['statut'], 'en_attente')
        # Le montant envoyé par le client est ignoré : c'est le prestataire qui fixe le prix
        self.assertEqual(float(response_res.data['montant']), 0.0)


class SecuritePaiementTests(APITestCase):
    """Non-régression des failles corrigées (paiements, séquestre, données exposées)."""

    def setUp(self):
        from django.core.cache import cache
        cache.clear()  # compteurs de limitation de débit remis à zéro entre les tests
        from django.utils import timezone
        self.categorie = Categorie.objects.create(nom="Plomberie", icone="wrench")
        self.u_prest = Compte.objects.create_user(
            username='prest', password='x-Str0ng-pass', type_compte='prestataire',
            email='prest@example.com', telephone='90000001', adresse='A')
        self.prest = Prestataire.objects.get(user=self.u_prest)
        self.prest.numero_flooz = '97000000'
        self.prest.save()
        self.u_client = Compte.objects.create_user(
            username='cli', password='x-Str0ng-pass', type_compte='client',
            email='cli@example.com', telephone='90000002', adresse='B')
        self.client_obj = Client.objects.get(user=self.u_client)
        self.service = Service.objects.create(
            prestataire=self.prest, nom='Fuite', categorie=self.categorie, description='d')
        self.resa = Reservation.objects.create(
            client=self.client_obj, service=self.service, montant=15000, prix_fixe=True,
            confirmation=True, statut='en_attente_paiement', moyen_paiement='TMoney')
        self.now = timezone.now()

    def test_client_ne_peut_pas_modifier_le_prix(self):
        self.client.force_authenticate(self.u_client)
        r = self.client.patch(f'/api/reservations/{self.resa.id}/', {'montant': 1, 'notes': 'x'}, format='json')
        self.assertEqual(r.status_code, 400)
        self.resa.refresh_from_db()
        self.assertEqual(float(self.resa.montant), 15000.0)

    def test_prestataire_ne_peut_pas_modifier_son_solde_ni_son_kyc(self):
        self.client.force_authenticate(self.u_prest)
        self.client.patch('/api/prestataire/profil/',
                          {'solde': 999999, 'statut_verification': 'verifie', 'type_abonnement': 'prestige'},
                          format='json')
        self.prest.refresh_from_db()
        self.assertEqual(float(self.prest.solde), 0.0)
        self.assertEqual(self.prest.statut_verification, 'non_verifie')
        self.assertEqual(self.prest.type_abonnement, 'gratuit')

    def test_profil_public_sans_donnees_sensibles(self):
        r = self.client.get(f'/api/services/{self.service.id}/')
        prest = r.data['prestataire']
        for champ in ('solde', 'numero_flooz', 'numero_mix', 'document_identite', 'abonnements_payes'):
            self.assertNotIn(champ, prest)
        self.assertNotIn('telephone', prest['user'])
        self.assertNotIn('email', prest['user'])

    def test_retrait_non_modifiable_apres_creation(self):
        from service.models import DemandeRetrait
        retrait = DemandeRetrait.objects.create(prestataire=self.prest, montant=100, methode='flooz',
                                                numero_paiement='97000000')
        self.client.force_authenticate(self.u_prest)
        r = self.client.patch(f'/api/retraits/{retrait.id}/', {'montant': 1000000}, format='json')
        self.assertEqual(r.status_code, 405)

    def test_callback_paygate_refuse_sans_bon_secret(self):
        from django.test import override_settings
        with override_settings(PAYGATE_CALLBACK_SECRET='secret-attendu'):
            r = self.client.post('/api/paiement/callback/?secret=faux', {'identifier': 'X'}, format='json')
        self.assertEqual(r.status_code, 403)

    def test_callback_forge_ne_confirme_pas_le_paiement(self):
        """Même avec le bon secret, un paiement n'est confirmé qu'après vérification auprès de PayGate."""
        from unittest.mock import patch
        from django.test import override_settings
        from service.models import Paiement
        p = Paiement.objects.create(reservation=self.resa, montant_total=15000, statut='pending',
                                    transaction_ref='SMTEST1')
        with override_settings(PAYGATE_CALLBACK_SECRET='s'), \
                patch('service.views_split.payment.verifier_statut_paygate', return_value={'status': 2}):
            self.client.post('/api/paiement/callback/?secret=s', {'identifier': 'SMTEST1', 'status': 0}, format='json')
        p.refresh_from_db()
        self.assertEqual(p.statut, 'pending')
        with override_settings(PAYGATE_CALLBACK_SECRET='s'), \
                patch('service.views_split.payment.verifier_statut_paygate', return_value={'status': 0, 'amount': 15000}):
            self.client.post('/api/paiement/callback/?secret=s', {'identifier': 'SMTEST1'}, format='json')
        p.refresh_from_db()
        self.resa.refresh_from_db()
        self.assertEqual(p.statut, 'confirme')
        self.assertEqual(self.resa.statut, 'confirmee')

    def test_montant_insuffisant_refuse(self):
        from unittest.mock import patch
        from django.test import override_settings
        from service.models import Paiement
        p = Paiement.objects.create(reservation=self.resa, montant_total=15000, statut='pending',
                                    transaction_ref='SMTEST2')
        with override_settings(PAYGATE_CALLBACK_SECRET='s'), \
                patch('service.views_split.payment.verifier_statut_paygate', return_value={'status': 0, 'amount': 100}):
            self.client.post('/api/paiement/callback/?secret=s', {'identifier': 'SMTEST2'}, format='json')
        p.refresh_from_db()
        self.assertEqual(p.statut, 'echoue')

    def test_reserver_sans_limite_par_jour(self):
        """Réserver est gratuit et sans limite : plus de plafond quotidien (ancien plan Drive)."""
        self.client.force_authenticate(self.u_client)
        for _ in range(4):
            r = self.client.post('/api/reservations/', {'service_id': self.resa.service_id, 'lieu': 'Bè'}, format='json')
            self.assertEqual(r.status_code, 201, r.data)

    def test_evaluation_seulement_si_terminee(self):
        self.resa.statut = 'confirmee'
        self.resa.save()
        self.client.force_authenticate(self.u_client)
        r = self.client.post(f'/api/reservations/{self.resa.id}/evaluer/', {'note': 5}, format='json')
        self.assertEqual(r.status_code, 400)

    def test_annulation_apres_paiement_passe_en_litige(self):
        from service.models import Paiement
        p = Paiement.objects.create(reservation=self.resa, montant_total=15000, statut='confirme',
                                    methode='tmoney', transaction_ref='SMTEST3')
        self.resa.paiement = p
        self.resa.statut = 'confirmee'
        self.resa.save()
        self.client.force_authenticate(self.u_client)
        r = self.client.patch(f'/api/reservations/{self.resa.id}/', {'statut': 'annulee'}, format='json')
        self.assertEqual(r.status_code, 200)
        self.resa.refresh_from_db()
        self.assertEqual(self.resa.statut, 'en_litige')

    def test_avis_affiche_prenom_initiale(self):
        from service.models import Evaluation
        self.u_client.first_name, self.u_client.last_name = 'Koffi', 'Mensah'
        self.u_client.save()
        ev = Evaluation.objects.create(note=5, commentaire='Top')
        self.resa.evaluation = ev
        self.resa.save()
        r = self.client.get(f'/api/evaluations/?service={self.service.id}')
        self.assertEqual(r.data[0]['client'], 'Koffi M.')

    def test_appel_reserve_aux_parties_de_la_reservation(self):
        """Un tiers ne peut pas lancer d'appel sur une réservation qui n'est pas la sienne."""
        intrus = Compte.objects.create_user(
            username='intrus', password='x-Str0ng-pass', type_compte='client',
            email='intrus@example.com', telephone='90000009', adresse='C')
        Client.objects.get_or_create(user=intrus)
        self.client.force_authenticate(intrus)
        r = self.client.post(f'/api/reservations/{self.resa.id}/appel/', {'sonner': False}, format='json')
        self.assertIn(r.status_code, (403, 404))

    def test_appel_autorise_renvoie_serveurs_ice(self):
        self.client.force_authenticate(self.u_client)
        r = self.client.post(f'/api/reservations/{self.resa.id}/appel/', {'sonner': False}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data['ice_servers'])

    def test_appel_refuse_sur_reservation_terminee(self):
        self.resa.statut = 'terminee'
        self.resa.save()
        self.client.force_authenticate(self.u_client)
        r = self.client.post(f'/api/reservations/{self.resa.id}/appel/', {'sonner': False}, format='json')
        self.assertEqual(r.status_code, 400)

    def test_liste_services_requetes_bornees(self):
        """Pas de requêtes N+1 : le nombre de requêtes ne croît pas avec le nombre de services."""
        from django.db import connection
        from django.test.utils import CaptureQueriesContext
        with CaptureQueriesContext(connection) as avant:
            self.client.get('/api/services/')
        for i in range(5):
            Service.objects.create(prestataire=self.prest, nom=f'S{i}', categorie=self.categorie, description='d')
        with CaptureQueriesContext(connection) as apres:
            self.client.get('/api/services/')
        self.assertLessEqual(len(apres), len(avant) + 2)

    # ── Double authentification des retraits (OTP) ──────────────────────
    def _code_recu(self):
        import re
        from django.core import mail
        return re.search(r'\b(\d{6})\b', mail.outbox[-1].body).group(1)

    def test_retrait_exige_un_code_valide(self):
        from django.test import override_settings
        from service.models import DemandeRetrait
        Compte.objects.filter(pk=self.u_prest.pk).update(solde=5000)
        self.client.force_authenticate(self.u_prest)
        donnees = {'montant': 1000, 'methode': 'flooz', 'numero_paiement': '97000000'}
        with override_settings(SIMULATE_PAYMENTS=False, DEBUG=False):
            r = self.client.post('/api/retraits/', donnees, format='json')
            self.assertEqual(r.status_code, 400)  # sans code
            r = self.client.post('/api/comptes/envoyer-code/', {'objet': 'retrait'}, format='json')
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.data['canal'], 'email')
            code = self._code_recu()
            faux = '000000' if code != '000000' else '111111'
            r = self.client.post('/api/retraits/', {**donnees, 'code': faux}, format='json')
            self.assertEqual(r.status_code, 400)
            r = self.client.post('/api/retraits/', {**donnees, 'code': code}, format='json')
            self.assertEqual(r.status_code, 201)
            # Usage unique : le même code ne permet pas un second retrait
            r = self.client.post('/api/retraits/', {**donnees, 'code': code}, format='json')
            self.assertEqual(r.status_code, 400)
        self.assertEqual(DemandeRetrait.objects.filter(prestataire=self.prest).count(), 1)
        self.u_prest.refresh_from_db()
        self.assertEqual(int(self.u_prest.solde), 4000)

    def test_code_bloque_apres_cinq_essais(self):
        from service.otp import envoyer_code, verifier_code, ErreurCode
        envoyer_code(self.u_prest, 'retrait')
        code = self._code_recu()
        faux = '000000' if code != '000000' else '111111'
        for _ in range(5):
            with self.assertRaises(ErreurCode):
                verifier_code(self.u_prest, 'retrait', faux)
        with self.assertRaises(ErreurCode):
            verifier_code(self.u_prest, 'retrait', code)  # même le bon code est refusé

    def test_code_stocke_uniquement_sous_forme_d_empreinte(self):
        from service.models import CodeVerification
        from service.otp import envoyer_code
        envoyer_code(self.u_prest, 'retrait')
        code = self._code_recu()
        self.assertNotIn(code, CodeVerification.objects.get(user=self.u_prest).empreinte)

    def test_changement_de_numero_annule_la_verification(self):
        Compte.objects.filter(pk=self.u_client.pk).update(telephone_verifie=True)
        self.u_client.refresh_from_db()
        self.u_client.telephone = '91111111'
        self.u_client.save()
        self.u_client.refresh_from_db()
        self.assertFalse(self.u_client.telephone_verifie)

    def test_releve_pdf(self):
        self.client.force_authenticate(self.u_prest)
        r = self.client.get('/api/paiements/releve-pdf/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r['Content-Type'], 'application/pdf')
        self.assertTrue(r.content.startswith(b'%PDF'))

    def test_refus_appel_depuis_notification(self):
        self.client.force_authenticate(self.u_prest)
        r = self.client.post(f'/api/reservations/{self.resa.id}/appel/refuser/', format='json')
        self.assertEqual(r.status_code, 200)

    # ── Audit : comptes, chat, fidélité ─────────────────────────────────
    def _inscription(self, **surcharge):
        from unittest.mock import patch
        donnees = {'username': 'nouveau', 'email': 'nouveau@example.com', 'first_name': 'A', 'last_name': 'B',
                   'telephone': '93000000', 'adresse': 'Lomé', 'password': 'Un-Mot2Passe-Solide'}
        donnees.update(surcharge)
        with patch('service.serializers.check_email_existence', return_value=(True, '')):
            return self.client.post('/api/auth/register_client/', donnees, format='json')

    def test_mot_de_passe_faible_refuse(self):
        r = self._inscription(password='1')
        self.assertEqual(r.status_code, 400)
        self.assertIn('password', r.data)

    def test_doublons_insensibles_a_la_casse_refuses(self):
        self.assertEqual(self._inscription(username='CLI').status_code, 400)      # « cli » existe
        self.assertEqual(self._inscription(email='CLI@EXAMPLE.COM').status_code, 400)
        self.assertEqual(self._inscription(telephone='90000002').status_code, 400)  # numéro déjà pris
        self.assertEqual(self._inscription().status_code, 201)

    def test_inscription_minimale(self):
        # Prénom, téléphone et mot de passe suffisent : identifiant généré, email vide → NULL
        for telephone in ('93000001', '93000002'):
            r = self.client.post('/api/auth/register/', {
                'first_name': 'Ama', 'telephone': telephone, 'password': 'Un-Mot2Passe-Solide', 'email': '',
            }, format='json')
            self.assertEqual(r.status_code, 201, r.data)
            self.assertTrue(r.data['username'].startswith('ama'))
            self.assertIsNone(r.data['email'])
        # Connexion avec le numéro écrit autrement ; même numéro refusé à l'inscription
        r = self.client.post('/api/auth/login/', {'username': '+228 93 00 00 01', 'password': 'Un-Mot2Passe-Solide'}, format='json')
        self.assertEqual(r.status_code, 200)
        r = self.client.post('/api/auth/register/', {'first_name': 'Kofi', 'telephone': '+228 93 00 00 02', 'password': 'Un-Mot2Passe-Solide'}, format='json')
        self.assertEqual(r.status_code, 400)
        self.assertIn('telephone', r.data)

    def test_chat_ne_divulgue_pas_les_coordonnees(self):
        from service.models import Message
        self.resa.statut = 'confirmee'
        self.resa.save()
        Message.objects.create(reservation=self.resa, sender=self.u_client, contenu='Bonjour')
        self.client.force_authenticate(self.u_prest)
        r = self.client.get(f'/api/reservations/{self.resa.id}/messages/')
        self.assertEqual(r.status_code, 200)
        expediteur = r.data[0]['sender']
        for champ in ('email', 'telephone', 'adresse'):
            self.assertNotIn(champ, expediteur)

    def test_chat_rafraichissement_incremental(self):
        from service.models import Message
        self.resa.statut = 'confirmee'
        self.resa.save()
        m1 = Message.objects.create(reservation=self.resa, sender=self.u_client, contenu='1')
        Message.objects.create(reservation=self.resa, sender=self.u_client, contenu='2')
        self.client.force_authenticate(self.u_prest)
        r = self.client.get(f'/api/reservations/{self.resa.id}/messages/?apres={m1.id}')
        self.assertEqual([m['contenu'] for m in r.data], ['2'])

    # ── Codes WhatsApp : mot de passe oublié ─────────────────────────────
    def test_mot_de_passe_oublie_par_code(self):
        from django.core import mail
        import re
        r = self.client.post('/api/auth/reset-code/', {'identifiant': 'cli@example.com'}, format='json')
        self.assertEqual(r.status_code, 200)
        # Numéro non vérifié : le code part par email, jamais sur le téléphone
        code = re.search(r'\b(\d{6})\b', mail.outbox[-1].body).group(1)
        r = self.client.post('/api/auth/reset-code/confirmer/', {
            'identifiant': 'cli@example.com', 'code': code, 'password': 'Nouveau-Mot2Passe'}, format='json')
        self.assertEqual(r.status_code, 200)
        self.u_client.refresh_from_db()
        self.assertTrue(self.u_client.check_password('Nouveau-Mot2Passe'))
        # Code à usage unique
        r = self.client.post('/api/auth/reset-code/confirmer/', {
            'identifiant': 'cli@example.com', 'code': code, 'password': 'Autre-Mot2Passe'}, format='json')
        self.assertEqual(r.status_code, 400)

    def test_mot_de_passe_oublie_pas_d_enumeration(self):
        r1 = self.client.post('/api/auth/reset-code/', {'identifiant': 'inconnu@example.com'}, format='json')
        r2 = self.client.post('/api/auth/reset-code/', {'identifiant': 'prest@example.com'}, format='json')
        self.assertEqual(r1.status_code, r2.status_code)
        self.assertEqual(r1.data, r2.data)

    def test_code_whatsapp_si_numero_verifie(self):
        from unittest.mock import patch
        from service.otp import envoyer_code
        Compte.objects.filter(pk=self.u_client.pk).update(telephone_verifie=True)
        self.u_client.refresh_from_db()
        with patch('service.otp._envoyer_whatsapp', return_value=True) as wa:
            res = envoyer_code(self.u_client, 'reset')
        self.assertEqual(res['canal'], 'whatsapp')
        self.assertTrue(wa.called)

    # ── Recherche guidée ─────────────────────────────────────────────────
    def _atelier(self):
        from service.models import Atelier
        return Atelier.objects.create(prestataire=self.prest, nom='Atelier', adresse='Lomé', latitude=6.13,
                                      longitude=1.22, telephone='90000001', est_actif=True)

    def test_recherche_guidee_par_categorie_sans_description(self):
        """Avant : l'identifiant numérique de catégorie faisait planter le serveur (« erreur réseau »)."""
        self._atelier()
        r = self.client.post('/api/smart-match/match/', {
            'lat': 6.125, 'lon': 1.232, 'categories': [self.categorie.id], 'distance_max': 37}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(any(m['service_id'] == self.service.id for m in r.data['top_matches']))

    def test_recherche_guidee_texte_avec_rayon_du_client(self):
        self._atelier()
        r = self.client.post('/api/smart-match/nlp_match/', {
            'query': 'fuite plomberie', 'lat': 6.125, 'lon': 1.232, 'distance_max': 12,
            'categories': [self.categorie.id]}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['filters']['distance_max'], 12.0)

    # ── Espèces : contrôle du prix déclaré ──────────────────────────────
    def test_ecart_de_prix_especes_signale(self):
        from service.models import Notification
        admin = Compte.objects.create_user(username='adm', password='x-Str0ng-pass', type_compte='client',
                                           email='adm@example.com', telephone='90000077', adresse='C', is_staff=True)
        self.resa.moyen_paiement = 'cash'
        self.resa.statut = 'terminee'
        self.resa.montant = 10000
        self.resa.save()
        self.client.force_authenticate(self.u_client)
        r = self.client.post(f'/api/reservations/{self.resa.id}/evaluer/',
                             {'note': 4, 'commentaire': 'ok', 'montant_paye': 25000}, format='json')
        self.assertEqual(r.status_code, 201)
        self.resa.refresh_from_db()
        self.assertTrue(self.resa.ecart_prix_signale)
        self.assertEqual(int(self.resa.montant_declare_client), 25000)
        self.assertTrue(Notification.objects.filter(user=admin, message__contains=reference('RES', self.resa.pk)).exists())

    def test_montant_conforme_non_signale(self):
        self.resa.moyen_paiement = 'cash'
        self.resa.statut = 'terminee'
        self.resa.montant = 10000
        self.resa.save()
        self.client.force_authenticate(self.u_client)
        self.client.post(f'/api/reservations/{self.resa.id}/evaluer/',
                         {'note': 5, 'commentaire': 'ok', 'montant_paye': 10000}, format='json')
        self.resa.refresh_from_db()
        self.assertFalse(self.resa.ecart_prix_signale)

    # ── Chat : réponse à un message, suppression ────────────────────────
    def test_reponse_et_suppression_de_message(self):
        from service.models import Message
        self.resa.statut = 'confirmee'
        self.resa.save()
        m1 = Message.objects.create(reservation=self.resa, sender=self.u_prest, contenu='Je passe à 10h')
        self.client.force_authenticate(self.u_client)
        r = self.client.post(f'/api/reservations/{self.resa.id}/messages/',
                             {'contenu': 'Parfait', 'reply_to': m1.id}, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data['reponse_a']['id'], m1.id)
        self.assertEqual(r.data['reponse_a']['apercu'], 'Je passe à 10h')
        # On ne peut pas supprimer le message d'un autre
        r2 = self.client.post(f'/api/reservations/{self.resa.id}/messages/supprimer/', {'message_id': m1.id}, format='json')
        self.assertEqual(r2.status_code, 403)
        # On peut supprimer le sien
        r3 = self.client.post(f'/api/reservations/{self.resa.id}/messages/supprimer/', {'message_id': r.data['id']}, format='json')
        self.assertEqual(r3.status_code, 200)
        r4 = self.client.get(f'/api/reservations/{self.resa.id}/messages/')
        supprime = next(m for m in r4.data if m['id'] == r.data['id'])
        self.assertTrue(supprime['supprime'])
        self.assertEqual(supprime['contenu'], '')
        # Les messages reçus sont marqués lus à l'ouverture
        m1.refresh_from_db()
        self.assertTrue(m1.lu)

    # ── Connexion par empreinte digitale ────────────────────────────────
    def test_connexion_biometrique(self):
        self.client.force_authenticate(self.u_client)
        cle = self.client.post('/api/auth/biometrie/activer/', {}, format='json').data['cle']
        self.client.force_authenticate(None)
        r = self.client.post('/api/auth/biometrie/connexion/', {'cle': cle}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['user']['id'], self.u_client.id)
        self.assertTrue(r.data['access'] and r.data['cle'] and r.data['cle'] != cle)
        # Usage unique : l'ancienne clé ne fonctionne plus
        r2 = self.client.post('/api/auth/biometrie/connexion/', {'cle': cle}, format='json')
        self.assertEqual(r2.status_code, 401)
        # Désactivation : la nouvelle clé est révoquée
        self.client.post('/api/auth/biometrie/desactiver/', {'cle': r.data['cle']}, format='json')
        r3 = self.client.post('/api/auth/biometrie/connexion/', {'cle': r.data['cle']}, format='json')
        self.assertEqual(r3.status_code, 401)

    def test_jeton_de_session_refuse_comme_cle_biometrique(self):
        from rest_framework_simplejwt.tokens import RefreshToken
        r = self.client.post('/api/auth/biometrie/connexion/', {'cle': str(RefreshToken.for_user(self.u_client))}, format='json')
        self.assertEqual(r.status_code, 401)
        r = self.client.post('/api/auth/biometrie/connexion/', {'cle': 'n-importe-quoi'}, format='json')
        self.assertEqual(r.status_code, 401)


class MaintienEnEveilTests(APITestCase):
    """Point d'appel des tâches planifiées (cron-job.org) et des applications."""

    def test_ping_public_et_sans_cache(self):
        r = self.client.get('/api/ping/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['status'], 'ok')
        self.assertEqual(r.json()['base'], 'ok')
        self.assertIn('no-cache', r['Cache-Control'])

    def test_ping_accepte_head_refuse_post(self):
        self.assertEqual(self.client.head('/api/ping/').status_code, 200)
        self.assertEqual(self.client.post('/api/ping/').status_code, 405)

    def test_accueil_ne_divulgue_aucun_lien(self):
        r = self.client.get('/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {'service': 'Service Market API'})

class MotDePasseOublieEnumerationTests(APITestCase):
    def test_confirmation_meme_reponse_compte_inconnu_ou_sans_code(self):
        Compte.objects.create_user(username='reel', email='reel@example.com', password='Ancien-Mot2Passe')
        donnees = {'code': '123456', 'password': 'Nouveau-Mot2Passe'}
        r1 = self.client.post('/api/auth/reset-code/confirmer/', {**donnees, 'identifiant': 'inconnu@example.com'}, format='json')
        r2 = self.client.post('/api/auth/reset-code/confirmer/', {**donnees, 'identifiant': 'reel@example.com'}, format='json')
        self.assertEqual(r1.status_code, r2.status_code)
        self.assertEqual(r1.data, r2.data)


class PagesPubliquesTests(APITestCase):
    """Adresses déclarées dans la Play Console : publiques, sans connexion, en HTML."""

    def test_pages_accessibles_sans_connexion(self):
        for adresse, titre in (('/politique-confidentialite', 'Politique de confidentialité'),
                               ('/supprimer-mon-compte', 'Supprimer mon compte')):
            r = self.client.get(adresse)
            self.assertEqual(r.status_code, 200)
            self.assertIn('text/html', r['Content-Type'])
            self.assertContains(r, titre)
            self.assertContains(r, 'mailto:')


class ComptesTestGooglePlayTests(APITestCase):
    """Comptes remis aux vérificateurs de Google Play (commande creer_comptes_test)."""
    MOTS_DE_PASSE = {'PLAY_TEST_CLIENT_PASSWORD': 'Client-Verif-2026', 'PLAY_TEST_PRO_PASSWORD': 'Pro-Verif-2026'}

    def _lancer(self, **variables):
        from io import StringIO
        from unittest.mock import patch
        from django.core.management import call_command
        with patch.dict('os.environ', variables):
            call_command('creer_comptes_test', stdout=StringIO())

    def _connexion(self, identifiant, mot_de_passe):
        return self.client.post('/api/auth/login/', {'username': identifiant, 'password': mot_de_passe}, format='json')

    def test_sans_variables_aucun_compte(self):
        self._lancer(PLAY_TEST_CLIENT_PASSWORD='', PLAY_TEST_PRO_PASSWORD='')
        self.assertFalse(Compte.objects.filter(username__startswith='verif_').exists())

    def test_connexion_et_relance_sans_doublon(self):
        self._lancer(**self.MOTS_DE_PASSE)
        self._lancer(**self.MOTS_DE_PASSE)
        self.assertEqual(Compte.objects.filter(username__startswith='verif_').count(), 2)
        for identifiant, mot_de_passe, type_compte in (('verif_client', 'Client-Verif-2026', 'client'),
                                                       ('verif_pro', 'Pro-Verif-2026', 'prestataire')):
            r = self._connexion(identifiant, mot_de_passe)
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.data['user']['type_compte'], type_compte)
            self.assertFalse(Compte.objects.get(username=identifiant).is_staff)

    def test_compte_supprime_par_le_verificateur_est_recree(self):
        from .comptes import anonymiser_compte
        self._lancer(**self.MOTS_DE_PASSE)
        anonymiser_compte(Compte.objects.get(username='verif_client'))
        self._lancer(**self.MOTS_DE_PASSE)
        self.assertEqual(self._connexion('verif_client', 'Client-Verif-2026').status_code, 200)

    def test_prestataire_absent_des_services_publics(self):
        self._lancer(**self.MOTS_DE_PASSE)
        r = self.client.get('/api/services/')
        self.assertNotContains(r, 'verif_pro')
