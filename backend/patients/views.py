import json

from django.http import HttpResponse
from django.utils import timezone
from rest_framework import generics, permissions, filters, status
from rest_framework.response import Response
from rest_framework.views import APIView
from audits.utils import log_action
from .models import Patient
from .serializers import PatientSerializer


class PatientListCreateView(generics.ListCreateAPIView):
    serializer_class = PatientSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'phone', 'blood_group']
    ordering_fields = ['created_at', 'name']

    def get_queryset(self):
        return Patient.objects.filter(clinic=self.request.user.doctor_profile.clinic)

    def perform_create(self, serializer):
        consent_status = serializer.validated_data.get('consent_status', True)
        serializer.save(
            doctor=self.request.user,
            clinic=self.request.user.doctor_profile.clinic,
            consent_timestamp=timezone.now() if consent_status else None,
        )
        log_action(self.request.user, 'PATIENT_CREATED', self.request, {'patient_id': serializer.instance.id})


class PatientRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PatientSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Patient.objects.filter(clinic=self.request.user.doctor_profile.clinic)

    def perform_destroy(self, instance):
        instance.is_deleted = True
        instance.deleted_at = timezone.now()
        instance.save(update_fields=['is_deleted', 'deleted_at'])
        log_action(self.request.user, 'PATIENT_SOFT_DELETED', self.request, {'patient_id': instance.id})


class PatientErasureRequestView(APIView):
    """DPDPA Right to Erasure: flags a patient for admin-reviewed anonymization, distinct from soft-delete."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        patient = Patient.objects.filter(clinic=request.user.doctor_profile.clinic, pk=pk).first()
        if not patient:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        patient.erasure_requested_at = timezone.now()
        patient.save(update_fields=['erasure_requested_at'])
        log_action(request.user, 'PATIENT_ERASURE_REQUESTED', request, {'patient_id': patient.id})
        return Response(PatientSerializer(patient).data)


class PatientAnonymizeView(APIView):
    """Admin-reviewed completion of a DPDPA erasure request: scrubs PII, preserves clinical/audit record."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if request.user.role != 'ADMIN':
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
        patient = Patient.all_objects.filter(pk=pk).first()
        if not patient:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        if not patient.erasure_requested_at:
            return Response({"detail": "No erasure request on file for this patient."}, status=status.HTTP_409_CONFLICT)
        patient.name = "REDACTED"
        patient.phone = "0000000000"
        patient.emergency_contact = None
        patient.insurance_id = None
        patient.is_anonymized = True
        patient.save()
        log_action(request.user, 'PATIENT_ANONYMIZED', request, {'patient_id': patient.id})
        return Response(PatientSerializer(patient).data)


class PatientDataExportView(APIView):
    """DPDPA Right to Access: exports all data held for a patient as JSON."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        patient = Patient.objects.filter(
            clinic=request.user.doctor_profile.clinic, pk=pk
        ).first()
        if not patient:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        from prescriptions.models import Prescription, PrescriptionItem
        prescriptions = Prescription.objects.filter(
            patient=patient
        ).prefetch_related('items__medicine')

        rx_data = []
        for rx in prescriptions:
            rx_data.append({
                'prescription_number': rx.prescription_number,
                'diagnosis': rx.diagnosis,
                'notes': rx.notes,
                'is_draft': rx.is_draft,
                'created_at': rx.created_at.isoformat(),
                'valid_until': rx.valid_until.isoformat() if rx.valid_until else None,
                'medicines': [
                    {
                        'generic_name': item.medicine.generic_name,
                        'dosage': item.dosage,
                        'frequency': item.frequency,
                        'duration': item.duration,
                    }
                    for item in rx.items.all()
                ],
            })

        export = {
            'export_generated_at': timezone.now().isoformat(),
            'patient': PatientSerializer(patient).data,
            'prescriptions': rx_data,
        }
        log_action(request.user, 'PATIENT_DATA_EXPORTED', request, {'patient_id': patient.id})
        response = HttpResponse(
            json.dumps(export, indent=2, default=str),
            content_type='application/json',
        )
        response['Content-Disposition'] = f'attachment; filename="patient_{pk}_data_export.json"'
        return response
