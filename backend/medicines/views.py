from django.http import HttpResponse
from rest_framework import generics, permissions, filters, status
from rest_framework.parsers import MultiPartParser
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView
from django_filters.rest_framework import DjangoFilterBackend
from audits.utils import log_action
from .models import Medicine, DrugInteraction
from .serializers import MedicineSerializer, DrugInteractionSerializer
from .permissions import IsAdminOrReadOnly
from .services import check_interactions
from .csv_io import import_csv, export_csv
from .filters import MedicineFilter


class MedicinePagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = 'page_size'
    max_page_size = 200


class MedicineListCreateView(generics.ListCreateAPIView):
    serializer_class = MedicineSerializer
    permission_classes = [permissions.IsAuthenticated, IsAdminOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = MedicineFilter
    search_fields = ['name', 'manufacturer_name', 'short_composition1', 'short_composition2']
    ordering_fields = ['name', 'price', 'manufacturer_name', 'type', 'created_at']
    ordering = ['name']
    queryset = Medicine.objects.all()
    pagination_class = MedicinePagination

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


class MedicineTypeListView(APIView):
    """Returns the distinct non-empty medicine types for filter dropdowns. Efficient at scale via index."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        types = (
            Medicine.objects.exclude(type='')
            .values_list('type', flat=True)
            .distinct()
            .order_by('type')
        )
        return Response(list(types))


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
        log_action(self.request.user, 'DDI_RULE_DELETED', self.request, {'medicine_id': instance.id})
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
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        medicine_ids = request.data.get('medicine_ids', [])
        patient_id = request.data.get('patient_id')
        if not isinstance(medicine_ids, list) or not medicine_ids:
            return Response({"detail": "medicine_ids must be a non-empty list."}, status=status.HTTP_400_BAD_REQUEST)
        alerts = check_interactions(medicine_ids, patient_id, doctor=request.user)
        return Response({"alerts": alerts})
