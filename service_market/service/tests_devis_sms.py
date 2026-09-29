from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from service.models import Atelier, Categorie, Client, Compte, DemandeDevis, Prestataire, Reservation, Service
from service.views_split.sms import signature_twilio

# Plus petit GIF valide
GIF = (b'GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00\x00\x00\x00'
       b',\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;')


def image():
    return SimpleUploadedFile('fuite.gif', GIF, content_type='image/gif')


class Base(APITestCase):
    def setUp(self):
        cache.clear()
        self.cat = Categorie.objects.create(nom='Plomberie', icone='wrench')
        self.u_client = Compte.objects.create_user(username='cli', password='x-Str0ng-pass', type_compte='client',
                                                   email='cli@example.com', telephone='90000002', adresse='Bè')
        self.artisans = []
        for i, (lat, lng) in enumerate([('6.14', '1.22'), ('6.15', '1.23'), ('9.55', '1.19')], 1):
            u = Compte.objects.create_user(username=f'art{i}', password='x-Str0ng-pass', type_compte='prestataire',
                                           email=f'art{i}@example.com', telephone=f'9100000{i}', adresse='Lomé')
            p = Prestataire.objects.get(user=u)
            Service.objects.create(prestataire=p, nom='Plombier dépannage', categorie=self.cat, description='d')
            Atelier.objects.create(prestataire=p, nom='Atelier', adresse='Bè Kpota', latitude=lat, longitude=lng, telephone='9')
            self.artisans.append(p)


class DevisTests(Base):
    def demander(self):
        self.client.force_authenticate(self.u_client)
        return self.client.post('/api/devis/', {'categorie': self.cat.id, 'description': 'Fuite sous l’évier',
                                                'latitude': '6.137', 'longitude': '1.212', 'photo_1': image()},
                                format='multipart')

    def test_parcours_complet(self):
        r = self.demander()
        self.assertEqual(r.status_code, 201, r.data)
        dem = r.data['id']

        # Kara (3e artisan, ~380 km) ne voit pas la demande
        self.client.force_authenticate(self.artisans[2].user)
        self.assertEqual(self.client.get('/api/devis/ouvertes/').data, [])

        offres = []
        for p, prix in ((self.artisans[0], 15000), (self.artisans[1], 12000)):
            self.client.force_authenticate(p.user)
            vue = self.client.get('/api/devis/ouvertes/').data
            self.assertEqual([d['id'] for d in vue], [dem])
            self.assertNotIn('offres', vue[0])  # un artisan ne voit pas les prix des concurrents
            r = self.client.post(f'/api/devis/{dem}/proposer/', {'montant': prix, 'delai': 'demain'})
            self.assertEqual(r.status_code, 201, r.data)
            offres.append(r.data['id'])

        self.client.force_authenticate(self.u_client)
        detail = self.client.get(f'/api/devis/{dem}/').data
        self.assertEqual([o['montant'] for o in detail['offres']], [12000, 15000])
        self.assertNotIn('telephone', detail['offres'][0]['prestataire'])

        r = self.client.post(f'/api/devis/{dem}/offres/{offres[1]}/accepter/')
        self.assertEqual(r.status_code, 200, r.data)
        resa = Reservation.objects.get(pk=r.data['reservation_id'])
        self.assertEqual((resa.montant, resa.statut, resa.prix_fixe), (12000, 'en_attente_paiement', True))
        self.assertEqual(resa.service.prestataire, self.artisans[1])
        self.assertEqual(DemandeDevis.objects.get(pk=dem).statut, 'attribuee')

        # Une fois attribuée, plus d'offre possible
        self.client.force_authenticate(self.artisans[0].user)
        self.assertEqual(self.client.post(f'/api/devis/{dem}/proposer/', {'montant': 9000}).status_code, 404)

    def test_photo_obligatoire_et_limite(self):
        self.client.force_authenticate(self.u_client)
        r = self.client.post('/api/devis/', {'categorie': self.cat.id, 'latitude': '6.1', 'longitude': '1.2'}, format='multipart')
        self.assertEqual(r.status_code, 400)
        for _ in range(3):
            self.assertEqual(self.demander().status_code, 201)
        self.assertEqual(self.demander().status_code, 429)

    def test_autre_client_ne_voit_pas_la_demande(self):
        dem = self.demander().data['id']
        autre = Compte.objects.create_user(username='cli2', password='x-Str0ng-pass', type_compte='client',
                                           email='c2@example.com', telephone='90000009', adresse='A')
        self.client.force_authenticate(autre)
        self.assertEqual(self.client.get(f'/api/devis/{dem}/').status_code, 404)
        self.assertEqual(self.client.post(f'/api/devis/{dem}/annuler/').status_code, 404)


@override_settings(TWILIO_AUTH_TOKEN='jeton-test', SMS_WEBHOOK_URL='https://api.example.com/api/sms/entrant/')
class SmsTests(Base):
    def sms(self, texte, de='+22890000002', signer=True):
        params = {'From': de, 'Body': texte}
        sig = signature_twilio('https://api.example.com/api/sms/entrant/', params, 'jeton-test') if signer else 'faux'
        return self.client.post('/api/sms/entrant/', params, HTTP_X_TWILIO_SIGNATURE=sig)

    def test_signature_obligatoire(self):
        self.assertEqual(self.sms('AIDE', signer=False).status_code, 403)

    def test_recherche_puis_reservation(self):
        r = self.sms('ARTISAN plombier Bè')
        self.assertEqual(r.status_code, 200)
        texte = r.content.decode()
        self.assertIn('1. ', texte)
        self.assertNotIn('9100000', texte)  # jamais le numéro de l'artisan
        r = self.sms('RESERVER 1')
        self.assertIn('Demande RES-', r.content.decode())
        resa = Reservation.objects.get(client=Client.objects.get(user=self.u_client))
        self.assertEqual(resa.statut, 'en_attente')

    def test_numero_inconnu_ne_peut_pas_reserver(self):
        self.sms('ARTISAN plombier', de='+22899999999')
        r = self.sms('RESERVER 1', de='+22899999999')
        self.assertIn('aucun compte', r.content.decode())
        self.assertFalse(Reservation.objects.exists())


class KycTests(Base):
    def test_pas_d_auto_verification_et_recto_verso_obligatoires(self):
        prest = self.artisans[0]
        self.client.force_authenticate(prest.user)
        # Recto seul : refusé
        r = self.client.post('/api/prestataires/soumettre_kyc/', {'document_identite': image()}, format='multipart')
        self.assertEqual(r.status_code, 400)
        # Sans selfie : refusé
        r = self.client.post('/api/prestataires/soumettre_kyc/', {
            'document_identite': image(), 'document_identite_verso': image()}, format='multipart')
        self.assertEqual(r.status_code, 400)
        # Une application qui prétend avoir vérifié l'identité n'obtient PAS le badge
        self.client.get('/api/comptes/kyc-defi/')
        r = self.client.post('/api/prestataires/soumettre_kyc/', {
            'document_identite': image(), 'document_identite_verso': image(), 'selfie': image(),
            'liveness_verified': 'true', 'biometric_confidence_score': '99'}, format='multipart')
        self.assertEqual(r.status_code, 200, r.data)
        prest.refresh_from_db()
        self.assertEqual(prest.statut_verification, 'en_cours')
        self.assertTrue(prest.document_identite_verso)
        self.assertIn("pièce d'identité", prest.selfie_defi)
