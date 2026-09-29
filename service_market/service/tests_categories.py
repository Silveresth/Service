from importlib import import_module

from django.apps import apps
from django.db import IntegrityError, connection
from django.test import TransactionTestCase

from service.models import Categorie, Compte, Prestataire, Service

fusion = import_module('service.migrations.0042_fusion_categories_en_double')


class CategoriesEnDoubleTests(TransactionTestCase):
    def test_fusion_rattache_les_services_a_la_premiere(self):
        # Simule l'état d'avant la contrainte : on la retire le temps de créer des doublons
        with connection.schema_editor() as editeur:
            editeur.remove_constraint(Categorie, Categorie._meta.constraints[0])
        gardee = Categorie.objects.create(nom='Maintenance Piscine', icone='bi-water')
        copie = Categorie.objects.create(nom='Maintenance Piscine', icone='bi-water')
        u = Compte.objects.create_user(username='p', password='x-Str0ng-pass', type_compte='prestataire',
                                       email='p@example.com', telephone='90000001', adresse='A')
        service = Service.objects.create(prestataire=Prestataire.objects.get(user=u), nom='S', categorie=copie, description='d')

        fusion.fusionner(apps, None)

        self.assertEqual(Categorie.objects.filter(nom='Maintenance Piscine').count(), 1)
        service.refresh_from_db()
        self.assertEqual(service.categorie_id, gardee.id)
        with connection.schema_editor() as editeur:
            editeur.add_constraint(Categorie, Categorie._meta.constraints[0])

    def test_plus_de_doublon_possible(self):
        Categorie.objects.create(nom='Vitrerie', icone='x')
        with self.assertRaises(IntegrityError):
            Categorie.objects.create(nom='vitrerie', icone='x')
