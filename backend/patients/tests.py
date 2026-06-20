import pytest
from patients.models import Patient


@pytest.mark.django_db
def test_create_patient_scopes_to_doctor_clinic(authed_client, doctor_user):
    resp = authed_client.post('/api/v1/patients/', {
        'name': 'Jane Doe', 'date_of_birth': '1985-05-05', 'gender': 'F', 'phone': '9000000000',
        'consent_status': True,
    }, format='json')
    assert resp.status_code == 201
    patient = Patient.objects.get(id=resp.data['id'])
    assert patient.clinic_id == doctor_user.doctor_profile.clinic_id
    assert patient.doctor == doctor_user
    assert patient.consent_timestamp is not None


@pytest.mark.django_db
def test_age_is_computed_from_date_of_birth(patient):
    assert patient.age == pytest.approx(35, abs=1)


@pytest.mark.django_db
def test_soft_delete_hides_patient_but_preserves_record(authed_client, patient):
    resp = authed_client.delete(f'/api/v1/patients/{patient.id}/')
    assert resp.status_code == 204
    patient.refresh_from_db()
    assert patient.is_deleted is True
    assert Patient.objects.filter(id=patient.id).count() == 0  # excluded from default manager
    assert Patient.all_objects.filter(id=patient.id).count() == 1  # still in the DB


@pytest.mark.django_db
def test_erasure_request_then_admin_anonymize(authed_client, admin_client, patient):
    resp = authed_client.post(f'/api/v1/patients/{patient.id}/request-erasure/')
    assert resp.status_code == 200
    patient.refresh_from_db()
    assert patient.erasure_requested_at is not None

    resp = admin_client.post(f'/api/v1/patients/{patient.id}/anonymize/')
    assert resp.status_code == 200
    patient.refresh_from_db()
    assert patient.is_anonymized is True
    assert patient.name == 'REDACTED'


@pytest.mark.django_db
def test_doctor_cannot_see_other_clinics_patients(authed_client, db):
    from users.models import User, Clinic, DoctorProfile
    other_clinic = Clinic.objects.create(name="Other Clinic", address="X", contact_number="1")
    other_doctor = User.objects.create_user(
        username='other', email='other@example.com', password='x', role='DOCTOR',
        approval_status='APPROVED', is_approved=True,
    )
    DoctorProfile.objects.create(
        user=other_doctor, clinic=other_clinic, phone='1', license_number='L2',
        qualifications='MBBS', mci_number='M2', specialization='Gen',
    )
    Patient.objects.create(clinic=other_clinic, doctor=other_doctor, name='Hidden', date_of_birth='1990-01-01', gender='M', phone='1')

    resp = authed_client.get('/api/v1/patients/')
    names = [p['name'] for p in resp.data['results']]
    assert 'Hidden' not in names
