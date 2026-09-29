"""Une même catégorie ne peut plus exister deux fois (casse ignorée).
Séparée de 0042 pour que la création de l'index se fasse dans sa propre transaction."""
import django.db.models.functions.text
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('service', '0042_fusion_categories_en_double'),
    ]

    operations = [
        migrations.AlterModelOptions(name='categorie', options={'ordering': ['id']}),
        migrations.AddConstraint(
            model_name='categorie',
            constraint=models.UniqueConstraint(django.db.models.functions.text.Lower('nom'), name='categorie_nom_unique'),
        ),
    ]
