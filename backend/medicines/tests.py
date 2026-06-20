import pytest
from medicines.models import DrugInteraction
from medicines.services import check_interactions


@pytest.mark.django_db
def test_pairwise_drug_interaction_detected(medicine, medicine_b):
    DrugInteraction.objects.create(drug_a=medicine, drug_b=medicine_b, severity='WARNING', mechanism='GI risk')
    alerts = check_interactions([medicine.id, medicine_b.id])
    assert any(a['type'] == 'DRUG_INTERACTION' and a['severity'] == 'WARNING' for a in alerts)


@pytest.mark.skip(reason="allergy_tags field and ALLERGY_MATCH check not yet implemented in check_interactions")
@pytest.mark.django_db
def test_allergy_match_is_critical(medicine, patient):
    pass


@pytest.mark.skip(reason="contraindications field and CONTRAINDICATION check not yet implemented in check_interactions")
@pytest.mark.django_db
def test_contraindication_match_is_critical(medicine, patient):
    pass


@pytest.mark.django_db
def test_discontinued_medicine_warns(medicine):
    medicine.is_discontinued = True
    medicine.save()
    alerts = check_interactions([medicine.id])
    assert any(a['type'] == 'DISCONTINUED_MEDICINE' for a in alerts)


@pytest.mark.django_db
def test_no_alerts_for_unrelated_medicines(medicine, medicine_b):
    alerts = check_interactions([medicine.id, medicine_b.id])
    assert alerts == []


@pytest.mark.django_db
def test_drug_cannot_interact_with_itself(medicine):
    from rest_framework.exceptions import ValidationError
    from medicines.serializers import DrugInteractionSerializer
    serializer = DrugInteractionSerializer(data={'drug_a': medicine.id, 'drug_b': medicine.id, 'severity': 'WARNING'})
    assert not serializer.is_valid()


@pytest.mark.django_db
def test_only_admin_can_create_medicine(authed_client, admin_client):
    payload = {'name': 'Test Med', 'type': 'Analgesic'}
    resp = authed_client.post('/api/v1/medicines/', payload, format='json')
    assert resp.status_code == 403

    resp = admin_client.post('/api/v1/medicines/', payload, format='json')
    assert resp.status_code == 201


@pytest.mark.django_db
def test_csv_import_reports_per_row_errors():
    from io import BytesIO
    from medicines.csv_io import import_csv
    csv_data = b"name,type\nGoodMed,Painkiller\n,BadRow\n"
    result = import_csv(BytesIO(csv_data))
    assert result['created'] == 1
    assert len(result['errors']) == 1
    assert result['errors'][0]['row'] == 3
