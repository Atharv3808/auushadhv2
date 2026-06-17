import pytest
from prescriptions.models import Prescription, PrescriptionTemplate


@pytest.mark.django_db
def test_draft_prescription_has_no_number(authed_client, patient):
    resp = authed_client.post('/api/v1/prescriptions/', {'patient_id': patient.id, 'diagnosis': 'Fever'}, format='json')
    assert resp.status_code == 201
    assert resp.data['prescription_number'] is None
    assert resp.data['is_draft'] is True


@pytest.mark.django_db
def test_finalize_assigns_number_and_generates_pdf(authed_client, patient, medicine):
    create_resp = authed_client.post('/api/v1/prescriptions/', {'patient_id': patient.id}, format='json')
    pid = create_resp.data['id']
    authed_client.post('/api/v1/prescriptions/items/', {
        'prescription': pid, 'medicine_id': medicine.id, 'dosage': '500mg', 'frequency': 'BD', 'duration': '5 days',
    }, format='json')

    resp = authed_client.patch(f'/api/v1/prescriptions/{pid}/', {'is_draft': False}, format='json')
    assert resp.status_code == 200
    assert resp.data['prescription_number'].startswith('AUO-')
    assert resp.data['pdf_file']

    prescription = Prescription.objects.get(id=pid)
    assert prescription.snapshot['doctor']['username']
    assert prescription.snapshot['items'][0]['medicine_name'] == 'Paracetamol'


@pytest.mark.django_db
def test_finalized_prescription_is_immutable(authed_client, patient, medicine):
    create_resp = authed_client.post('/api/v1/prescriptions/', {'patient_id': patient.id}, format='json')
    pid = create_resp.data['id']
    authed_client.post('/api/v1/prescriptions/items/', {
        'prescription': pid, 'medicine_id': medicine.id, 'dosage': '500mg', 'frequency': 'BD', 'duration': '5 days',
    }, format='json')
    authed_client.patch(f'/api/v1/prescriptions/{pid}/', {'is_draft': False}, format='json')

    resp = authed_client.patch(f'/api/v1/prescriptions/{pid}/', {'diagnosis': 'Changed'}, format='json')
    assert resp.status_code == 409
    assert resp.data['error']['code'] == 'PRESCRIPTION_FINALIZED'


@pytest.mark.django_db
def test_critical_ddi_blocks_finalize_without_override(authed_client, patient, medicine):
    medicine.allergy_tags = ['Paracetamol']
    medicine.save()
    patient.allergies = ['Paracetamol']
    patient.save()

    create_resp = authed_client.post('/api/v1/prescriptions/', {'patient_id': patient.id}, format='json')
    pid = create_resp.data['id']
    authed_client.post('/api/v1/prescriptions/items/', {
        'prescription': pid, 'medicine_id': medicine.id, 'dosage': '500mg', 'frequency': 'BD', 'duration': '5 days',
    }, format='json')

    resp = authed_client.patch(f'/api/v1/prescriptions/{pid}/', {'is_draft': False}, format='json')
    assert resp.status_code == 409
    assert resp.data['error']['code'] == 'DDI_ACKNOWLEDGEMENT_REQUIRED'

    resp = authed_client.patch(f'/api/v1/prescriptions/{pid}/', {'is_draft': False, 'ddi_override_acknowledged': True}, format='json')
    assert resp.status_code == 200


@pytest.mark.django_db
def test_save_as_template_and_apply(authed_client, patient, medicine):
    create_resp = authed_client.post('/api/v1/prescriptions/', {'patient_id': patient.id}, format='json')
    pid = create_resp.data['id']
    authed_client.post('/api/v1/prescriptions/items/', {
        'prescription': pid, 'medicine_id': medicine.id, 'dosage': '500mg', 'frequency': 'BD', 'duration': '5 days',
    }, format='json')

    resp = authed_client.post(f'/api/v1/prescriptions/{pid}/save-as-template/', {'name': 'Fever Protocol'}, format='json')
    assert resp.status_code == 201
    template_id = resp.data['id']
    assert PrescriptionTemplate.objects.get(id=template_id).items.count() == 1

    resp = authed_client.post(f'/api/v1/prescriptions/templates/{template_id}/apply/', {'patient_id': patient.id}, format='json')
    assert resp.status_code == 201
    assert len(resp.data['items']) == 1
    assert PrescriptionTemplate.objects.get(id=template_id).usage_count == 1


@pytest.mark.django_db
def test_reuse_creates_new_draft_with_current_date(authed_client, patient, medicine):
    create_resp = authed_client.post('/api/v1/prescriptions/', {'patient_id': patient.id, 'diagnosis': 'Flu'}, format='json')
    pid = create_resp.data['id']
    authed_client.post('/api/v1/prescriptions/items/', {
        'prescription': pid, 'medicine_id': medicine.id, 'dosage': '500mg', 'frequency': 'BD', 'duration': '5 days',
    }, format='json')
    authed_client.patch(f'/api/v1/prescriptions/{pid}/', {'is_draft': False}, format='json')

    resp = authed_client.post(f'/api/v1/prescriptions/{pid}/reuse/', format='json')
    assert resp.status_code == 201
    assert resp.data['is_draft'] is True
    assert resp.data['prescription_number'] is None
    assert resp.data['diagnosis'] == 'Flu'
    assert len(resp.data['items']) == 1


@pytest.mark.django_db
def test_idempotency_key_prevents_duplicate_creation(authed_client, patient):
    resp1 = authed_client.post('/api/v1/prescriptions/', {'patient_id': patient.id, 'idempotency_key': 'abc123'}, format='json')
    resp2 = authed_client.post('/api/v1/prescriptions/', {'patient_id': patient.id, 'idempotency_key': 'abc123'}, format='json')
    assert resp1.data['id'] == resp2.data['id']
    assert Prescription.objects.filter(idempotency_key='abc123').count() == 1


@pytest.mark.django_db
def test_public_verify_endpoint_exposes_no_phi(authed_client, patient, medicine):
    create_resp = authed_client.post('/api/v1/prescriptions/', {'patient_id': patient.id, 'diagnosis': 'Secret diagnosis'}, format='json')
    pid = create_resp.data['id']
    authed_client.post('/api/v1/prescriptions/items/', {
        'prescription': pid, 'medicine_id': medicine.id, 'dosage': '500mg', 'frequency': 'BD', 'duration': '5 days',
    }, format='json')
    finalize_resp = authed_client.patch(f'/api/v1/prescriptions/{pid}/', {'is_draft': False}, format='json')
    number = finalize_resp.data['prescription_number']

    from rest_framework.test import APIClient
    anon_client = APIClient()
    resp = anon_client.get(f'/api/v1/prescriptions/verify/{number}/')
    assert resp.status_code == 200
    body_text = str(resp.data)
    assert 'Secret diagnosis' not in body_text
    assert 'Paracetamol' not in body_text
    assert resp.data['is_valid'] is True
