import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0003_backfill_clinic'),
    ]

    operations = [
        migrations.RemoveField(model_name='doctorprofile', name='clinic_name'),
        migrations.RemoveField(model_name='doctorprofile', name='clinic_address'),
        migrations.RemoveField(model_name='doctorprofile', name='clinic_phone'),
        migrations.RemoveField(model_name='doctorprofile', name='clinic_logo'),
        migrations.AlterField(
            model_name='doctorprofile',
            name='clinic',
            field=models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='doctors', to='users.clinic'),
        ),
    ]
