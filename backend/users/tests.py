import pytest
from users.models import User


REGISTER_PAYLOAD = {
    'username': 'newdoc', 'email': 'newdoc@example.com', 'password': 'StrongPass123',
    'phone': '7000000000', 'license_number': 'LICX1', 'qualifications': 'MBBS',
    'mci_number': 'MCIX1', 'specialization': 'General', 'clinic_name': 'New Clinic',
    'clinic_address': 'Addr', 'clinic_contact_number': '7000000001',
}


@pytest.mark.django_db
def test_registration_creates_pending_unverified_doctor(api_client):
    resp = api_client.post('/api/v1/auth/register/', REGISTER_PAYLOAD, format='json')
    assert resp.status_code == 201
    user = User.objects.get(email='newdoc@example.com')
    assert user.approval_status == 'PENDING'
    assert user.email_verified is False
    assert user.doctor_profile.clinic.name == 'New Clinic'


@pytest.mark.django_db
def test_unapproved_doctor_cannot_login(api_client):
    api_client.post('/api/v1/auth/register/', REGISTER_PAYLOAD, format='json')
    resp = api_client.post('/api/v1/auth/login/', {'email': 'newdoc@example.com', 'password': 'StrongPass123'}, format='json')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_approved_doctor_can_login(api_client, doctor_user):
    resp = api_client.post('/api/v1/auth/login/', {'email': 'doctor1@example.com', 'password': 'StrongPass123'}, format='json')
    assert resp.status_code == 200
    assert 'access' in resp.data


@pytest.mark.django_db
def test_account_locks_after_threshold_failed_logins(api_client, doctor_user):
    for _ in range(5):
        api_client.post('/api/v1/auth/login/', {'email': 'doctor1@example.com', 'password': 'wrong'}, format='json')
    doctor_user.refresh_from_db()
    assert doctor_user.locked_until is not None

    # The 6th request may itself be rejected by the auth-endpoint rate limit (5/min) rather
    # than reaching the lockout check — both are correct "access denied" outcomes here.
    resp = api_client.post('/api/v1/auth/login/', {'email': 'doctor1@example.com', 'password': 'wrong'}, format='json')
    assert resp.status_code in (401, 429)
    if resp.status_code == 401:
        assert 'locked' in str(resp.data).lower()


@pytest.mark.django_db
def test_admin_can_approve_only_after_email_verified(admin_client, doctor_user):
    doctor_user.approval_status = 'PENDING'
    doctor_user.email_verified = False
    doctor_user.save()

    resp = admin_client.patch(f'/api/v1/auth/doctors/{doctor_user.id}/approve/', {'approval_status': 'APPROVED'}, format='json')
    assert resp.status_code == 400

    doctor_user.email_verified = True
    doctor_user.save()
    resp = admin_client.patch(f'/api/v1/auth/doctors/{doctor_user.id}/approve/', {'approval_status': 'APPROVED'}, format='json')
    assert resp.status_code == 200
    doctor_user.refresh_from_db()
    assert doctor_user.approval_status == 'APPROVED'


@pytest.mark.django_db
def test_non_admin_cannot_approve_doctors(authed_client, doctor_user):
    resp = authed_client.patch(f'/api/v1/auth/doctors/{doctor_user.id}/approve/', {'approval_status': 'APPROVED'}, format='json')
    assert resp.status_code == 403


@pytest.mark.django_db
def test_non_owner_cannot_edit_clinic_profile(authed_client, doctor_user):
    doctor_user.doctor_profile.is_clinic_owner = False
    doctor_user.doctor_profile.save()
    resp = authed_client.patch('/api/v1/auth/clinic/', {'name': 'Hacked Name'}, format='json')
    assert resp.status_code == 403
