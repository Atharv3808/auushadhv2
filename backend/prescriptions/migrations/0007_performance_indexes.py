from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('prescriptions', '0006_prescription_snapshot_and_more'),
    ]

    operations = [
        migrations.AddIndex(
            model_name='prescription',
            index=models.Index(fields=['doctor', 'is_draft', '-created_at'], name='rx_doctor_draft_created_idx'),
        ),
        migrations.AddIndex(
            model_name='prescription',
            index=models.Index(fields=['patient', '-created_at'], name='rx_patient_created_idx'),
        ),
        migrations.AddIndex(
            model_name='prescription',
            index=models.Index(fields=['prescription_number'], name='rx_number_idx'),
        ),
        migrations.AddIndex(
            model_name='prescriptionitem',
            index=models.Index(fields=['prescription', 'medicine'], name='rxitem_prescription_medicine_idx'),
        ),
        migrations.AddIndex(
            model_name='prescriptiontemplate',
            index=models.Index(fields=['doctor', '-usage_count'], name='template_doctor_usage_idx'),
        ),
    ]
