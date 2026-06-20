from datetime import date

from django.db import migrations


def backfill(apps, schema_editor):
    Patient = apps.get_model('patients', 'Patient')
    for patient in Patient.objects.all():
        if patient.clinic_id is None:
            try:
                patient.clinic_id = patient.doctor.doctor_profile.clinic_id
            except Exception:
                pass
        if patient.date_of_birth is None and patient.age is not None:
            today = date.today()
            patient.date_of_birth = date(today.year - patient.age, today.month, today.day)
        patient.save(update_fields=['clinic', 'date_of_birth'])


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('patients', '0003_patient_clinic_patient_consent_timestamp_and_more'),
    ]

    operations = [
        migrations.RunPython(backfill, noop),
    ]
