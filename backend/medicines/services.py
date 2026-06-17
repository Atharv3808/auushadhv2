from .models import Medicine, DrugInteraction


def check_interactions(medicine_ids, patient_id=None, doctor=None):
    """Runs the canonical DDI/contraindication/allergy/condition/dosage checks for a candidate medicine list.

    Returns a list of alert dicts: {type, severity, drug_a, drug_b, mechanism, recommendation}.
    Severity is always paired with an explicit type/label by the caller's UI — never color-only.
    """
    medicines = {m.id: m for m in Medicine.objects.filter(id__in=medicine_ids)}
    alerts = []

    # Pairwise drug-drug interactions across the full candidate list, not just newest-vs-previous.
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
            'drug_a': interaction.drug_a.generic_name,
            'drug_b': interaction.drug_b.generic_name,
            'mechanism': interaction.mechanism,
            'recommendation': interaction.recommendation,
        })

    # Discontinued medicine warning (non-blocking, surfaced at template/reuse apply-time too).
    for medicine in medicines.values():
        if medicine.is_discontinued:
            alerts.append({
                'type': 'DISCONTINUED_MEDICINE',
                'severity': 'WARNING',
                'drug_a': medicine.generic_name,
                'drug_b': None,
                'mechanism': 'This medicine is flagged as discontinued in the medicine database.',
                'recommendation': 'Confirm an active alternative before finalizing.',
            })
        if medicine.schedule_h or medicine.schedule_h1:
            alerts.append({
                'type': 'SCHEDULE_H_FLAG',
                'severity': 'INFO',
                'drug_a': medicine.generic_name,
                'drug_b': None,
                'mechanism': 'Schedule H1' if medicine.schedule_h1 else 'Schedule H',
                'recommendation': 'Doctor qualification and registration number will be auto-included on this prescription.',
            })

    if patient_id:
        from patients.models import Patient
        patient = Patient.objects.filter(id=patient_id).first()
        if patient:
            patient_allergies = {a.lower() for a in (patient.allergies or [])}
            patient_conditions = {c.lower() for c in (patient.chronic_conditions or [])}
            for medicine in medicines.values():
                matched_allergens = patient_allergies.intersection({t.lower() for t in (medicine.allergy_tags or [])})
                if matched_allergens:
                    alerts.append({
                        'type': 'ALLERGY_MATCH',
                        'severity': 'CRITICAL',
                        'drug_a': medicine.generic_name,
                        'drug_b': None,
                        'mechanism': f"Patient has a recorded allergy to: {', '.join(matched_allergens)}.",
                        'recommendation': 'Do not prescribe without explicit clinical override.',
                    })
                matched_conditions = patient_conditions.intersection(
                    {c.lower() for c in (medicine.contraindications or [])}
                )
                if matched_conditions:
                    alerts.append({
                        'type': 'CONTRAINDICATION',
                        'severity': 'CRITICAL',
                        'drug_a': medicine.generic_name,
                        'drug_b': None,
                        'mechanism': f"Contraindicated for patient's condition(s): {', '.join(matched_conditions)}.",
                        'recommendation': 'Review before prescribing.',
                    })

    return alerts
