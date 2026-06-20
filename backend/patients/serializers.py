from rest_framework import serializers
from .models import Patient


class PatientSerializer(serializers.ModelSerializer):
    age = serializers.ReadOnlyField()

    class Meta:
        model = Patient
        fields = [
            'id', 'clinic', 'doctor', 'name', 'date_of_birth', 'age', 'gender', 'phone',
            'blood_group', 'allergies', 'chronic_conditions', 'weight', 'height',
            'emergency_contact', 'insurance_id', 'consent_status', 'consent_timestamp',
            'consent_version', 'is_deleted', 'erasure_requested_at', 'is_anonymized',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['clinic', 'doctor', 'is_deleted', 'erasure_requested_at', 'is_anonymized']
