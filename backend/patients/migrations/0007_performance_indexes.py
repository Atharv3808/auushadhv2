from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('patients', '0006_fix_null_json_fields'),
    ]

    operations = [
        migrations.AddIndex(
            model_name='patient',
            index=models.Index(fields=['doctor', 'is_deleted'], name='patient_doctor_deleted_idx'),
        ),
        migrations.AddIndex(
            model_name='patient',
            index=models.Index(fields=['clinic', 'is_deleted'], name='patient_clinic_deleted_idx'),
        ),
    ]
