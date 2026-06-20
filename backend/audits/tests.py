import pytest
from audits.models import AuditLog
from audits.utils import log_action


@pytest.mark.django_db
def test_log_action_creates_record(doctor_user):
    log_action(doctor_user, 'TEST_ACTION', None, {'key': 'value'})
    assert AuditLog.objects.filter(user=doctor_user, action='TEST_ACTION').exists()


@pytest.mark.django_db
def test_audit_log_has_no_update_or_delete_endpoint(authed_client, doctor_user):
    log_action(doctor_user, 'TEST_ACTION', None, {})
    log = AuditLog.objects.first()
    resp = authed_client.patch(f'/api/v1/audits/{log.id}/', {'action': 'TAMPERED'}, format='json')
    assert resp.status_code == 404  # no detail/update route exists at all, only the list endpoint


@pytest.mark.django_db
def test_doctor_only_sees_own_audit_logs(authed_client, doctor_user, admin_user):
    log_action(doctor_user, 'DOCTOR_ACTION', None, {})
    log_action(admin_user, 'ADMIN_ACTION', None, {})

    resp = authed_client.get('/api/v1/audits/')
    actions = [a['action'] for a in resp.data['results']]
    assert 'DOCTOR_ACTION' in actions
    assert 'ADMIN_ACTION' not in actions


@pytest.mark.django_db
def test_admin_sees_all_audit_logs(admin_client, doctor_user, admin_user):
    log_action(doctor_user, 'DOCTOR_ACTION', None, {})
    log_action(admin_user, 'ADMIN_ACTION', None, {})

    resp = admin_client.get('/api/v1/audits/')
    actions = [a['action'] for a in resp.data['results']]
    assert 'DOCTOR_ACTION' in actions
    assert 'ADMIN_ACTION' in actions
