from datetime import timedelta

from django.core.cache import cache
from django.db import transaction
from django.db.models import Q, Count
from django.utils import timezone
from rest_framework import generics, permissions, status, filters
from rest_framework.response import Response
from rest_framework.views import APIView
from audits.utils import log_action
from medicines.services import check_interactions
from .services import generate_prescription_pdf, build_snapshot
from .models import (
    Prescription,
    PrescriptionItem,
    PrescriptionTemplate,
    PrescriptionTemplateItem,
)
from .serializers import (
    PrescriptionSerializer,
    PrescriptionItemSerializer,
    PrescriptionTemplateSerializer,
    PrescriptionTemplateItemSerializer,
)


def _next_prescription_number():
    year = timezone.now().year
    with transaction.atomic():
        last_prescription = (
            Prescription.objects.select_for_update()
            .filter(prescription_number__startswith=f"AUO-{year}-")
            .order_by('-prescription_number')
            .first()
        )
        seq = int(last_prescription.prescription_number.split('-')[-1]) + 1 if last_prescription else 1
        return f"AUO-{year}-{seq:04d}"


class PrescriptionListCreateView(generics.ListCreateAPIView):
    serializer_class = PrescriptionSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['created_at']

    def get_queryset(self):
        qs = Prescription.objects.filter(doctor=self.request.user).order_by('-created_at')
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(Q(prescription_number__icontains=search) | Q(patient__name__icontains=search))
        is_draft = self.request.query_params.get('is_draft')
        if is_draft is not None:
            qs = qs.filter(is_draft=is_draft.lower() == 'true')
        return qs

    def create(self, request, *args, **kwargs):
        idempotency_key = request.data.get('idempotency_key')
        if idempotency_key:
            existing = Prescription.objects.filter(idempotency_key=idempotency_key, doctor=request.user).first()
            if existing:
                return Response(self.get_serializer(existing).data, status=status.HTTP_200_OK)
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(doctor=self.request.user)
        log_action(self.request.user, 'PRESCRIPTION_CREATED', self.request, {'prescription_id': serializer.instance.id})


class PrescriptionRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PrescriptionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Prescription.objects.filter(doctor=self.request.user)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if not instance.is_draft:
            return Response(
                {"error": {"code": "PRESCRIPTION_FINALIZED", "message": "Finalized prescriptions are immutable.", "details": {}}},
                status=status.HTTP_409_CONFLICT,
            )

        finalizing = request.data.get('is_draft') is False
        alerts = None
        if finalizing:
            medicine_ids = list(instance.items.values_list('medicine_id', flat=True))
            alerts = check_interactions(medicine_ids, instance.patient_id, doctor=request.user) if medicine_ids else []
            has_critical = any(a['severity'] == 'CRITICAL' for a in alerts)
            if has_critical and not request.data.get('ddi_override_acknowledged'):
                return Response(
                    {"error": {"code": "DDI_ACKNOWLEDGEMENT_REQUIRED", "message": "Critical drug safety alerts must be acknowledged before finalizing.", "details": {"alerts": alerts}}},
                    status=status.HTTP_409_CONFLICT,
                )

            # Check for Schedule H1 medicines — require explicit acknowledgement
            h1_items = instance.items.filter(medicine__schedule_h1=True).select_related('medicine')
            if h1_items.exists() and not request.data.get('h1_acknowledged'):
                h1_names = [i.medicine.generic_name for i in h1_items]
                return Response(
                    {
                        "error": {
                            "code": "H1_ACKNOWLEDGEMENT_REQUIRED",
                            "message": "This prescription contains Schedule H1 controlled substances. Prescriber acknowledgement required.",
                            "details": {"h1_medicines": h1_names}
                        }
                    },
                    status=status.HTTP_409_CONFLICT,
                )

        response = super().update(request, *args, **kwargs)
        if finalizing and response.status_code < 400:
            instance.ddi_alerts = alerts
            instance.prescription_number = _next_prescription_number()
            instance.snapshot = build_snapshot(instance)
            instance.save(update_fields=['ddi_alerts', 'prescription_number', 'snapshot'])
            try:
                from .tasks import generate_pdf_async
                generate_pdf_async.delay(instance.id)
            except Exception:
                # Fall back to synchronous if Celery not available
                generate_prescription_pdf(instance)
            response.data['ddi_alerts'] = alerts
            response.data['prescription_number'] = instance.prescription_number
            response.data['pdf_file'] = instance.pdf_file.url if instance.pdf_file else None
            response.data['valid_until'] = instance.valid_until
            log_action(request.user, 'PRESCRIPTION_FINALIZED', request, {'prescription_id': instance.id})
            cache.delete(f"analytics:{request.user.id}")
            from notifications.utils import notify
            notify(request.user, 'PRESCRIPTION_FINALIZED', 'Prescription finalized',
                   f"Prescription {instance.prescription_number} for {instance.patient.name} has been finalized.", 'SUCCESS')
        return response


class DoctorAnalyticsView(APIView):
    """Doctor-level analytics (Section 14): today/week/month counts, top medicines, return-patient rate.

    Return Patient Rate = % of this doctor's patients with >=2 prescriptions in the trailing 90 days.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        cache_key = f"analytics:{request.user.id}"
        cached = cache.get(cache_key)
        if cached is not None:
            return Response(cached)

        now = timezone.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        week_start = now - timedelta(days=7)
        month_start = now - timedelta(days=30)
        ninety_days_ago = now - timedelta(days=90)

        base = Prescription.objects.filter(doctor=request.user, is_draft=False)
        today_count = base.filter(created_at__gte=today_start).count()
        week_count = base.filter(created_at__gte=week_start).count()
        month_count = base.filter(created_at__gte=month_start).count()

        top_medicines = (
            PrescriptionItem.objects.filter(prescription__doctor=request.user, prescription__is_draft=False)
            .values('medicine__generic_name')
            .annotate(count=Count('id'))
            .order_by('-count')[:5]
        )

        recent = base.filter(created_at__gte=ninety_days_ago)
        patient_counts = recent.values('patient_id').annotate(count=Count('id'))
        total_patients_seen = patient_counts.count()
        returning_patients = sum(1 for p in patient_counts if p['count'] >= 2)
        return_patient_rate = round((returning_patients / total_patients_seen) * 100, 1) if total_patients_seen else 0.0

        data = {
            'today_count': today_count,
            'week_count': week_count,
            'month_count': month_count,
            'top_medicines': [{'name': m['medicine__generic_name'], 'count': m['count']} for m in top_medicines],
            'return_patient_rate': return_patient_rate,
        }
        cache.set(cache_key, data, 300)
        return Response(data)


class PrescriptionVerifyView(APIView):
    """Public QR-verification endpoint. Confirms authenticity only — no diagnosis/medicines/PHI."""
    permission_classes = [permissions.AllowAny]

    def get(self, request, prescription_number):
        prescription = Prescription.objects.filter(prescription_number=prescription_number, is_draft=False).first()
        if not prescription:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        is_valid = prescription.valid_until is None or prescription.valid_until >= timezone.now().date()
        snapshot = prescription.snapshot or {}
        return Response({
            "prescription_number": prescription.prescription_number,
            "doctor_name": snapshot.get('doctor', {}).get('username', prescription.doctor.username),
            "clinic_name": snapshot.get('clinic', {}).get('name', prescription.doctor.doctor_profile.clinic.name),
            "issue_date": prescription.created_at.date(),
            "valid_until": prescription.valid_until,
            "is_valid": is_valid,
        })


class PrescriptionItemListCreateView(generics.ListCreateAPIView):
    serializer_class = PrescriptionItemSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PrescriptionItem.objects.filter(prescription__doctor=self.request.user)

    def create(self, request, *args, **kwargs):
        prescription = Prescription.objects.filter(id=request.data.get('prescription'), doctor=request.user).first()
        if not prescription:
            return Response({"detail": "Prescription not found."}, status=status.HTTP_404_NOT_FOUND)
        if not prescription.is_draft:
            return Response(
                {"error": {"code": "PRESCRIPTION_FINALIZED", "message": "Cannot add items to a finalized prescription.", "details": {}}},
                status=status.HTTP_409_CONFLICT,
            )
        return super().create(request, *args, **kwargs)


class PrescriptionItemRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PrescriptionItemSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PrescriptionItem.objects.filter(prescription__doctor=self.request.user)

    def _guard_draft(self, instance):
        if not instance.prescription.is_draft:
            return Response(
                {"error": {"code": "PRESCRIPTION_FINALIZED", "message": "Cannot modify items on a finalized prescription.", "details": {}}},
                status=status.HTTP_409_CONFLICT,
            )
        return None

    def update(self, request, *args, **kwargs):
        guard = self._guard_draft(self.get_object())
        if guard:
            return guard
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        guard = self._guard_draft(self.get_object())
        if guard:
            return guard
        return super().destroy(request, *args, **kwargs)


class PrescriptionApplyTemplateView(APIView):
    """Template apply workflow (Section 11): creates a new draft prescription pre-filled
    from a saved template, flags stale medicines (discontinued/changed) as warnings rather
    than silently inserting them, and bumps the template's usage count."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        template = PrescriptionTemplate.objects.filter(pk=pk, doctor=request.user).first()
        if not template:
            return Response({"detail": "Template not found."}, status=status.HTTP_404_NOT_FOUND)
        patient_id = request.data.get('patient_id')
        if not patient_id:
            return Response({"detail": "patient_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        prescription = Prescription.objects.create(doctor=request.user, patient_id=patient_id)
        warnings = []
        for item in template.items.select_related('medicine').all():
            PrescriptionItem.objects.create(
                prescription=prescription, medicine=item.medicine,
                dosage=item.dosage, frequency=item.frequency, duration=item.duration, notes=item.notes,
            )
            if item.medicine.is_discontinued:
                warnings.append(f"{item.medicine.generic_name} is marked discontinued in the medicine database.")
            elif item.medicine.default_dosage and item.medicine.default_dosage != item.dosage:
                warnings.append(f"{item.medicine.generic_name}'s default dosage has changed since this template was saved.")

        template.usage_count += 1
        template.save(update_fields=['usage_count'])
        log_action(request.user, 'TEMPLATE_APPLIED', request, {'template_id': template.id, 'prescription_id': prescription.id})

        data = PrescriptionSerializer(prescription).data
        data['warnings'] = warnings
        return Response(data, status=status.HTTP_201_CREATED)


class SaveAsTemplateView(APIView):
    """Lets a doctor save an existing (draft or finalized) prescription's medicine list as a reusable template."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        prescription = Prescription.objects.filter(pk=pk, doctor=request.user).first()
        if not prescription:
            return Response({"detail": "Prescription not found."}, status=status.HTTP_404_NOT_FOUND)
        name = request.data.get('name')
        if not name:
            return Response({"detail": "name is required."}, status=status.HTTP_400_BAD_REQUEST)

        template = PrescriptionTemplate.objects.create(name=name, doctor=request.user)
        for item in prescription.items.all():
            PrescriptionTemplateItem.objects.create(
                template=template, medicine=item.medicine,
                dosage=item.dosage, frequency=item.frequency, duration=item.duration, notes=item.notes,
            )
        log_action(request.user, 'TEMPLATE_CREATED', request, {'template_id': template.id, 'source_prescription_id': prescription.id})
        return Response(PrescriptionTemplateSerializer(template).data, status=status.HTTP_201_CREATED)


class ReusePrescriptionView(APIView):
    """Reuse workflow (Section 11): History -> Reuse -> new draft, same patient + medicines,
    open for editing. Date always defaults to now via auto_now_add — never copied from the original."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        source = Prescription.objects.filter(pk=pk, doctor=request.user).first()
        if not source:
            return Response({"detail": "Prescription not found."}, status=status.HTTP_404_NOT_FOUND)

        new_prescription = Prescription.objects.create(
            doctor=request.user, patient=source.patient, diagnosis=source.diagnosis, notes=source.notes,
        )
        warnings = []
        for item in source.items.select_related('medicine').all():
            PrescriptionItem.objects.create(
                prescription=new_prescription, medicine=item.medicine,
                dosage=item.dosage, frequency=item.frequency, duration=item.duration, notes=item.notes,
            )
            if item.medicine.is_discontinued:
                warnings.append(f"{item.medicine.generic_name} is marked discontinued in the medicine database.")

        log_action(request.user, 'PRESCRIPTION_REUSED', request, {'source_id': source.id, 'new_id': new_prescription.id})
        data = PrescriptionSerializer(new_prescription).data
        data['warnings'] = warnings
        return Response(data, status=status.HTTP_201_CREATED)


class PrescriptionTemplateListCreateView(generics.ListCreateAPIView):
    serializer_class = PrescriptionTemplateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PrescriptionTemplate.objects.filter(doctor=self.request.user).order_by('-usage_count')

    def perform_create(self, serializer):
        serializer.save(doctor=self.request.user)


class PrescriptionTemplateRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PrescriptionTemplateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PrescriptionTemplate.objects.filter(doctor=self.request.user)

    def perform_update(self, serializer):
        serializer.save()
        log_action(self.request.user, 'TEMPLATE_UPDATED', self.request, {'template_id': serializer.instance.id})

    def perform_destroy(self, instance):
        log_action(self.request.user, 'TEMPLATE_DELETED', self.request, {'template_id': instance.id})
        instance.delete()


class PrescriptionTemplateItemListCreateView(generics.ListCreateAPIView):
    serializer_class = PrescriptionTemplateItemSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PrescriptionTemplateItem.objects.filter(template__doctor=self.request.user)


class PrescriptionTemplateItemRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PrescriptionTemplateItemSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PrescriptionTemplateItem.objects.filter(template__doctor=self.request.user)
