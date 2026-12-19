"""Blocage entre utilisateurs et signalement de contenus (règles Google Play sur les
contenus publiés par les utilisateurs et les contenus produits par une IA)."""
from django.core.cache import cache
from rest_framework.test import APITestCase

from commerce.models import Boutique
from service.consumers import CallConsumer, ChatConsumer
from service.models import (
    Blocage, Categorie, Client, DemandeDevis, Evaluation, Message, Notification, OffreDevis, Prestataire,
    Reservation, Service, SignalementContenu,
)
from service.tests_audit import compte


def sync(classe, nom):
    """Méthode d'un consumer sans son enveloppe asynchrone."""
    return vars(classe)[nom].func


class ModerationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.cat = Categorie.objects.create(nom='Plomberie', icone='x')
        self.u_art = compte('artisan', 'prestataire')
        self.art = Prestataire.objects.get(user=self.u_art)
        self.u_cli = compte('client')
        self.cli = Client.objects.get(user=self.u_cli)
        self.u_tiers = compte('tiers')
        self.admin = compte('admin', is_staff=True)
        self.service = Service.objects.create(prestataire=self.art, nom='Fuite', categorie=self.cat, description='d')
        self.resa = Reservation.objects.create(client=self.cli, service=self.service, montant=5000, statut='confirmee')
        self.msg = Message.objects.create(reservation=self.resa, sender=self.u_art, contenu='Propos insultant')

    def _post(self, user, url, donnees=None):
        self.client.force_authenticate(user)
        return self.client.post(url, donnees or {}, format='json')

    def _bloquer(self, qui=None, cible=None):
        return self._post(qui or self.u_cli, '/api/blocages/', {'compte': (cible or self.u_art).pk})

    # ── Blocage ──
    def test_bloquer_lister_debloquer(self):
        self.assertEqual(self._bloquer().status_code, 201)
        self.assertEqual(self._bloquer().status_code, 200)  # déjà bloqué : pas de doublon
        liste = self.client.get('/api/blocages/').data
        self.assertEqual([b['compte']['id'] for b in liste], [self.u_art.pk])
        self.assertNotIn('telephone', liste[0]['compte'])
        self.client.force_authenticate(self.u_art)
        self.assertEqual(self.client.get('/api/blocages/').data, [])  # la personne bloquée n'est pas prévenue
        self.client.force_authenticate(self.u_cli)
        self.assertEqual(self.client.delete(f'/api/blocages/{self.u_art.pk}/').status_code, 204)
        self.assertFalse(Blocage.objects.exists())

    def test_blocage_refuse_soi_meme_inconnu_ou_sans_lien(self):
        self.assertEqual(self._bloquer(cible=self.u_cli).status_code, 400)
        self.assertEqual(self._post(self.u_cli, '/api/blocages/', {'compte': 'abc'}).status_code, 404)
        # Aucun échange avec ce client : son identité ne doit pas être révélée
        self.assertEqual(self._bloquer(cible=self.u_tiers).status_code, 404)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/blocages/').status_code, 401)

    def test_blocage_coupe_messages_et_appels_dans_les_deux_sens(self):
        self._bloquer()
        for user in (self.u_cli, self.u_art):
            r = self._post(user, f'/api/reservations/{self.resa.pk}/messages/', {'contenu': 'bonjour'})
            self.assertEqual(r.status_code, 403)
            self.assertEqual(self._post(user, f'/api/reservations/{self.resa.pk}/appel/').status_code, 403)
            chat, appel = ChatConsumer(), CallConsumer()
            chat.user = appel.user = user
            appel.reservation_id = self.resa.pk
            self.assertTrue(sync(ChatConsumer, 'refus_envoi')(chat, self.resa.pk))
            self.assertFalse(sync(CallConsumer, 'peut_appeler')(appel))
        self.assertEqual(Message.objects.count(), 1)
        # L'historique reste lisible (preuve en cas de litige)
        self.assertEqual(len(self.client.get(f'/api/reservations/{self.resa.pk}/messages/').data), 1)

    def test_sans_blocage_rien_ne_change(self):
        r = self._post(self.u_cli, f'/api/reservations/{self.resa.pk}/messages/', {'contenu': 'bonjour'})
        self.assertEqual(r.status_code, 201)
        chat = ChatConsumer()
        chat.user = self.u_cli
        self.assertIsNone(sync(ChatConsumer, 'refus_envoi')(chat, self.resa.pk))

    def test_blocage_empeche_reservation_et_devis(self):
        self._bloquer(self.u_art, self.u_cli)
        r = self._post(self.u_cli, '/api/reservations/reserver/', {'service_id': self.service.pk})
        self.assertEqual(r.status_code, 403)
        demande = DemandeDevis.objects.create(client=self.cli, categorie=self.cat, latitude=6.1, longitude=1.2)
        self.assertEqual(self._post(self.u_art, f'/api/devis/{demande.pk}/proposer/', {'montant': 5000}).status_code, 403)
        self.assertEqual(self.client.get('/api/devis/ouvertes/').data, [])
        offre = OffreDevis.objects.create(demande=demande, prestataire=self.art, montant=5000)
        r = self._post(self.u_cli, f'/api/devis/{demande.pk}/offres/{offre.pk}/accepter/')
        self.assertEqual(r.status_code, 403)
        self.assertEqual(Reservation.objects.count(), 1)

    # ── Signalements ──
    def _signaler(self, user, **donnees):
        return self._post(user, '/api/signalements-contenu/', {'motif': 'Propos injurieux', **donnees})

    def test_signaler_un_message(self):
        with self.captureOnCommitCallbacks(execute=True):
            r = self._signaler(self.u_cli, type='message', reference=self.msg.pk, details='Il m’insulte')
        self.assertEqual(r.status_code, 201, r.data)
        s = SignalementContenu.objects.get()
        # Le texte est copié par le serveur : il reste consultable si l'auteur supprime son message
        self.assertEqual((s.auteur, s.vise, s.extrait), (self.u_cli, self.u_art, 'Propos insultant'))
        self.assertEqual(Notification.objects.filter(user=self.admin).count(), 1)
        # Même signalement envoyé deux fois : ni doublon, ni seconde alerte
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self._signaler(self.u_cli, type='message', reference=self.msg.pk).status_code, 200)
        self.assertEqual(Notification.objects.filter(user=self.admin).count(), 1)

    def test_signaler_un_message_etranger_ou_le_sien_refuse(self):
        self.assertEqual(self._signaler(self.u_tiers, type='message', reference=self.msg.pk).status_code, 404)
        self.assertEqual(self._signaler(self.u_art, type='message', reference=self.msg.pk).status_code, 400)
        self.assertFalse(SignalementContenu.objects.exists())

    def test_signaler_une_reponse_de_l_assistant(self):
        r = self._signaler(self.u_cli, type='assistant', extrait='Réponse choquante')
        self.assertEqual(r.status_code, 201)
        s = SignalementContenu.objects.get()
        self.assertEqual((s.vise, s.extrait), (None, 'Réponse choquante'))
        self.assertEqual(self._signaler(self.u_cli, type='assistant').status_code, 400)

    def test_signaler_utilisateur_avis_et_boutique(self):
        avis = Evaluation.objects.create(note=1, commentaire='Avis haineux')
        Reservation.objects.filter(pk=self.resa.pk).update(evaluation=avis)
        boutique = Boutique.objects.create(proprietaire=self.u_tiers, nom='Quinca', telephone='90', adresse='Lomé')
        self.assertEqual(self._signaler(self.u_cli, type='utilisateur', reference=self.u_art.pk).status_code, 201)
        self.assertEqual(self._signaler(self.u_art, type='avis', reference=avis.pk).status_code, 201)
        self.assertEqual(self._signaler(self.u_cli, type='boutique', reference=boutique.pk).status_code, 201)
        vises = dict(SignalementContenu.objects.values_list('type', 'vise__username'))
        self.assertEqual(vises, {'utilisateur': 'artisan', 'avis': 'client', 'boutique': 'tiers'})

    def test_signalement_invalide(self):
        for donnees in ({'type': 'autre'}, {'type': 'message'}, {'type': 'message', 'reference': 999999},
                        {'type': 'assistant', 'extrait': 'x', 'motif': ''}):
            self.assertIn(self._signaler(self.u_cli, **donnees).status_code, (400, 404), donnees)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post('/api/signalements-contenu/', {'type': 'assistant'}, format='json').status_code, 401)

    def test_seule_l_administration_lit_et_traite(self):
        self._signaler(self.u_cli, type='message', reference=self.msg.pk)
        pk = SignalementContenu.objects.get().pk
        self.assertEqual(self.client.get('/api/signalements-contenu/').status_code, 403)
        self.assertEqual(self._post(self.u_cli, f'/api/signalements-contenu/{pk}/traiter/').status_code, 403)
        self.client.force_authenticate(self.admin)
        ligne = self.client.get('/api/signalements-contenu/').data[0]
        self.assertEqual((ligne['auteur_nom'], ligne['vise_nom'], ligne['traite']), ('client', 'artisan', False))
        self.assertEqual(self._post(self.admin, f'/api/signalements-contenu/{pk}/traiter/').status_code, 200)
        self.assertTrue(SignalementContenu.objects.get().traite)

    def test_suppression_du_compte_efface_les_blocages(self):
        from service.comptes import anonymiser_compte
        self._bloquer()
        anonymiser_compte(self.u_cli)
        self.assertFalse(Blocage.objects.exists())
