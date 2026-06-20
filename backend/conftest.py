from datetime import date

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient


@pytest.fixture(autouse=True)
def clear_throttle_cache():
    # DRF throttling is IP-keyed and persists across tests via the cache backend;
    # without this, login/registration tests interfere with each other's rate limits.
    cache.clear()
    yield
    cache.clear()

from users.models import User, Clinic, DoctorProfile
from patients.models import Patient
from medicines.models import Medicine


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def clinic(db):
    return Clinic.objects.create(name="Test Clinic", address="123 Main St", contact_number="9999999999")


@pytest.fixture
def doctor_user(db, clinic):
    user = User.objects.create_user(
        username="doctor1", email="doctor1@example.com", password="StrongPass123",
        role="DOCTOR", approval_status="APPROVED", is_approved=True, email_verified=True,
    )
    DoctorProfile.objects.create(
        user=user, clinic=clinic, is_clinic_owner=True, phone="9999999999",
        license_number="LIC001", qualifications="MBBS", mci_number="MCI001", specialization="General",
    )
    return user


@pytest.fixture
def admin_user(db):
    return User.objects.create_user(
        username="admin1", email="admin1@example.com", password="StrongPass123",
        role="ADMIN", approval_status="APPROVED", is_approved=True, email_verified=True,
        is_staff=True,
    )


@pytest.fixture
def patient(db, doctor_user, clinic):
    return Patient.objects.create(
        clinic=clinic, doctor=doctor_user, name="Test Patient", date_of_birth=date(1990, 1, 1),
        gender="M", phone="8888888888", consent_status=True,
    )


@pytest.fixture
def medicine(db):
    return Medicine.objects.create(name="Paracetamol", manufacturer_name="Generic", type="Analgesic")


@pytest.fixture
def medicine_b(db):
    return Medicine.objects.create(name="Ibuprofen", manufacturer_name="Generic", type="NSAID")


@pytest.fixture
def authed_client(doctor_user):
    client = APIClient()
    client.force_authenticate(user=doctor_user)
    return client


@pytest.fixture
def admin_client(admin_user):
    client = APIClient()
    client.force_authenticate(user=admin_user)
    return client
