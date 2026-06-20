from .models import Medicine, DrugInteraction


def check_interactions(medicine_ids, patient_id=None, doctor=None):
    """Server-side DDI and discontinued-medicine check for a candidate medicine list.

    Returns a list of alert dicts: {type, severity, drug_a, drug_b, mechanism, recommendation}.
    """
    medicines = {m.id: m for m in Medicine.objects.filter(id__in=medicine_ids)}
    alerts = []

    interactions = DrugInteraction.objects.filter(
        drug_a_id__in=medicine_ids, drug_b_id__in=medicine_ids
    ).select_related('drug_a', 'drug_b')
    seen_pairs = set()
    for interaction in interactions:
        pair = frozenset({interaction.drug_a_id, interaction.drug_b_id})
        if pair in seen_pairs:
            continue
        seen_pairs.add(pair)
        alerts.append({
            'type': 'DRUG_INTERACTION',
            'severity': interaction.severity,
            'drug_a': interaction.drug_a.name,
            'drug_b': interaction.drug_b.name,
            'mechanism': interaction.mechanism,
            'recommendation': interaction.recommendation,
        })

    for medicine in medicines.values():
        if medicine.is_discontinued:
            alerts.append({
                'type': 'DISCONTINUED_MEDICINE',
                'severity': 'WARNING',
                'drug_a': medicine.name,
                'drug_b': None,
                'mechanism': 'This medicine is flagged as discontinued in the medicine database.',
                'recommendation': 'Confirm an active alternative before finalizing.',
            })

    return alerts
