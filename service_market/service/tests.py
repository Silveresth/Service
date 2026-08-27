from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from service.models import Compte, Client, Prestataire, Service, Categorie, Reservation

User = get_user_model()

class ServiceMarketAPITests(APITestCase):
    def setUp(self):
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

