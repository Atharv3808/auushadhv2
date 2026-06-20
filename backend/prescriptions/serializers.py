from rest_framework import serializers
from .models import (
    Prescription,
    PrescriptionItem,
    PrescriptionTemplate,
    PrescriptionTemplateItem,
)
from medicines.models import Medicine
from medicines.serializers import MedicineSerializer
from patients.serializers import PatientSerializer


class PrescriptionItemSerializer(serializers.ModelSerializer):
    medicine = MedicineSerializer(read_only=True)
    medicine_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = PrescriptionItem
        fields = '__all__'

    def validate_medicine_id(self, value):
        try:
            medicine = Medicine.objects.get(pk=value)
        except Medicine.DoesNotExist:
            raise serializers.ValidationError("Medicine not found.")
        if medicine.is_discontinued:
            raise serializers.ValidationError(f"'{medicine.name}' is discontinued and cannot be prescribed.")
        return value

    def validate_dosage(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError("Dosage is required.")
        if len(value.strip()) < 2:
            raise serializers.ValidationError("Dosage must be at least 2 characters.")
        return value.strip()

    def validate_frequency(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError("Frequency is required.")
        return value.strip()

    def validate_duration(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError("Duration is required.")
        return value.strip()


class PrescriptionSerializer(serializers.ModelSerializer):
    items = PrescriptionItemSerializer(many=True, read_only=True)
    patient = PatientSerializer(read_only=True)
    patient_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = Prescription
        fields = '__all__'
        read_only_fields = ['doctor', 'prescription_number', 'ddi_alerts', 'snapshot']


class PrescriptionTemplateItemSerializer(serializers.ModelSerializer):
    medicine = MedicineSerializer(read_only=True)
    medicine_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = PrescriptionTemplateItem
        fields = '__all__'


class PrescriptionTemplateSerializer(serializers.ModelSerializer):
    items = PrescriptionTemplateItemSerializer(many=True, read_only=True)

    class Meta:
        model = PrescriptionTemplate
        fields = '__all__'
        read_only_fields = ['doctor']
