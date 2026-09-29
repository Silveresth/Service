"""Fusionne les catégories créées en double (même nom, casse ignorée) : les services
et demandes de devis sont rattachés à la plus ancienne, les copies sont supprimées.
La contrainte d'unicité est ajoutée dans la migration suivante (0043) : PostgreSQL
refuse de créer un index dans la même transaction que ces modifications de données
(« pending trigger events »)."""
from django.db import migrations


def fusionner(apps, schema_editor):
    Categorie = apps.get_model('service', 'Categorie')
    Service = apps.get_model('service', 'Service')
    DemandeDevis = apps.get_model('service', 'DemandeDevis')
    gardees = {}
    for cat in Categorie.objects.order_by('id'):
        cle = cat.nom.strip().lower()
        if cle not in gardees:
            gardees[cle] = cat
            continue
        Service.objects.filter(categorie=cat).update(categorie=gardees[cle])
        DemandeDevis.objects.filter(categorie=cat).update(categorie=gardees[cle])
        cat.delete()


class Migration(migrations.Migration):

    dependencies = [
        ('service', '0041_demandedevis_offredevis_and_more'),
    ]

    operations = [
        migrations.RunPython(fusionner, migrations.RunPython.noop),
    ]
