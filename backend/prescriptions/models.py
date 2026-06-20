from django.db import models
from users.models import User
from patients.models import Patient
from medicines.models import Medicine


class PrescriptionTemplate(models.Model):
    name = models.CharField(max_length=100)
    doctor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='templates')
    usage_count = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class PrescriptionTemplateItem(models.Model):
    template = models.ForeignKey(PrescriptionTemplate, on_delete=models.CASCADE, related_name='items')
    medicine = models.ForeignKey(Medicine, on_delete=models.CASCADE)
    dosage = models.CharField(max_length=100)
    frequency = models.CharField(max_length=100)
    duration = models.CharField(max_length=100)
    notes = models.TextField(blank=True, null=True)


class Prescription(models.Model):
    doctor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='prescriptions')
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='prescriptions')
    # Null while drafting; assigned only at finalize time (see Prescription Numbering Audit fix).
    prescription_number = models.CharField(max_length=50, unique=True, null=True, blank=True)
    diagnosis = models.TextField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    is_draft = models.BooleanField(default=True)
    valid_until = models.DateField(blank=True, null=True)
    idempotency_key = models.CharField(max_length=100, blank=True, null=True, unique=True)
    ddi_alerts = models.JSONField(default=list, blank=True)
    ddi_override_acknowledged = models.BooleanField(default=False)
    pdf_file = models.FileField(upload_to='prescriptions/', blank=True, null=True)
    # Immutable point-in-time copy of doctor/clinic/patient/item data, captured at finalize.
    # Source-of-truth FKs above can drift (patient renamed, medicine redefined); this can't.
    snapshot = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class PrescriptionItem(models.Model):
    prescription = models.ForeignKey(Prescription, on_delete=models.CASCADE, related_name='items')
    medicine = models.ForeignKey(Medicine, on_delete=models.CASCADE)
    dosage = models.CharField(max_length=100)
    frequency = models.CharField(max_length=100)
    duration = models.CharField(max_length=100)
    notes = models.TextField(blank=True, null=True)
