"""Fusionne les catégories créées en double (même nom, casse ignorée) : les services
et demandes de devis sont rattachés à la plus ancienne, les copies sont supprimées.
Une contrainte d'unicité empêche ensuite toute nouvelle copie."""
import django.db.models.functions.text
from django.db import migrations, models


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
        migrations.AlterModelOptions(name='categorie', options={'ordering': ['id']}),
        migrations.AddConstraint(
            model_name='categorie',
            constraint=models.UniqueConstraint(django.db.models.functions.text.Lower('nom'), name='categorie_nom_unique'),
        ),
    ]
