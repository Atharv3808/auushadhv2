from django.http import HttpResponse
from rest_framework import generics, permissions, filters, status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from audits.utils import log_action
from .models import Medicine, DrugInteraction
from .serializers import MedicineSerializer, DrugInteractionSerializer
from .permissions import IsAdminOrReadOnly
from .services import check_interactions
from .csv_io import import_csv, export_csv


class MedicineListCreateView(generics.ListCreateAPIView):
    serializer_class = MedicineSerializer
    permission_classes = [permissions.IsAuthenticated, IsAdminOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['generic_name', 'category']
    ordering_fields = ['created_at', 'generic_name']
    queryset = Medicine.objects.all()

    def perform_create(self, serializer):
        serializer.save()
        log_action(self.request.user, 'MEDICINE_CREATED', self.request, {'medicine_id': serializer.instance.id})


class MedicineRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = MedicineSerializer
    permission_classes = [permissions.IsAuthenticated, IsAdminOrReadOnly]
    queryset = Medicine.objects.all()

    def perform_update(self, serializer):
        serializer.save()
        log_action(self.request.user, 'MEDICINE_UPDATED', self.request, {'medicine_id': serializer.instance.id})

    def perform_destroy(self, instance):
        log_action(self.request.user, 'MEDICINE_DELETED', self.request, {'medicine_id': instance.id})
        instance.delete()


class DrugInteractionListCreateView(generics.ListCreateAPIView):
    serializer_class = DrugInteractionSerializer
    permission_classes = [permissions.IsAuthenticated, IsAdminOrReadOnly]
    queryset = DrugInteraction.objects.all()

    def perform_create(self, serializer):
        serializer.save()
        log_action(self.request.user, 'DDI_RULE_CREATED', self.request, {'interaction_id': serializer.instance.id})


class DrugInteractionRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DrugInteractionSerializer
    permission_classes = [permissions.IsAuthenticated, IsAdminOrReadOnly]
    queryset = DrugInteraction.objects.all()

    def perform_update(self, serializer):
        serializer.save()
        log_action(self.request.user, 'DDI_RULE_UPDATED', self.request, {'interaction_id': serializer.instance.id})

    def perform_destroy(self, instance):
        log_action(self.request.user, 'DDI_RULE_DELETED', self.request, {'interaction_id': instance.id})
        instance.delete()


class MedicineCSVImportView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminOrReadOnly]
    parser_classes = [MultiPartParser]

    def post(self, request):
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({"detail": "file is required."}, status=status.HTTP_400_BAD_REQUEST)
        result = import_csv(file_obj.file)
        log_action(request.user, 'MEDICINE_CSV_IMPORTED', request, {'created': result['created'], 'error_count': len(result['errors'])})
        return Response(result)


class MedicineCSVExportView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminOrReadOnly]

    def get(self, request):
        csv_data = export_csv()
        response = HttpResponse(csv_data, content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="medicines.csv"'
        return response


class InteractionCheckView(APIView):
    """Canonical server-side DDI/contraindication/allergy/condition check, used at prescription save time."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        medicine_ids = request.data.get('medicine_ids', [])
        patient_id = request.data.get('patient_id')
        if not isinstance(medicine_ids, list) or not medicine_ids:
            return Response({"detail": "medicine_ids must be a non-empty list."}, status=status.HTTP_400_BAD_REQUEST)
        alerts = check_interactions(medicine_ids, patient_id, doctor=request.user)
        return Response({"alerts": alerts})
