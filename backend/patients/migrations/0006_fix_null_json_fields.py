from django.db import migrations


def fix_nulls(apps, schema_editor):
    Patient = apps.get_model('patients', 'Patient')
    Patient.objects.filter(allergies__isnull=True).update(allergies=[])
    Patient.objects.filter(chronic_conditions__isnull=True).update(chronic_conditions=[])


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('patients', '0005_finalize_patient_model'),
    ]

    operations = [
        migrations.RunPython(fix_nulls, noop),
    ]
