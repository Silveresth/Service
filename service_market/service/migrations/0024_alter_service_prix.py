from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('service', '0023_fcm_device'),
    ]

    operations = [
        migrations.AlterField(
            model_name='service',
            name='prix',
            field=models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, default=0),
        ),
    ]
