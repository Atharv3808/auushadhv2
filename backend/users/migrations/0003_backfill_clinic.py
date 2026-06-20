from django.db import migrations


def backfill_clinics(apps, schema_editor):
    DoctorProfile = apps.get_model('users', 'DoctorProfile')
    Clinic = apps.get_model('users', 'Clinic')
    for profile in DoctorProfile.objects.filter(clinic__isnull=True):
        clinic = Clinic.objects.create(
            name=profile.clinic_name or 'Unnamed Clinic',
            address=profile.clinic_address or '',
            contact_number=profile.clinic_phone or '',
        )
        profile.clinic = clinic
        profile.is_clinic_owner = True
        profile.save(update_fields=['clinic', 'is_clinic_owner'])


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0002_clinic_doctorprofile_is_clinic_owner_and_more'),
    ]

    operations = [
        migrations.RunPython(backfill_clinics, noop),
    ]
