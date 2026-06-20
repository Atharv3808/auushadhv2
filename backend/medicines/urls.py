from django.urls import path
from .views import (
    MedicineListCreateView,
    MedicineRetrieveUpdateDestroyView,
    MedicineTypeListView,
    DrugInteractionListCreateView,
    DrugInteractionRetrieveUpdateDestroyView,
    InteractionCheckView,
    MedicineCSVImportView,
    MedicineCSVExportView,
)


urlpatterns = [
    path('', MedicineListCreateView.as_view(), name='medicine_list'),
    path('<int:pk>/', MedicineRetrieveUpdateDestroyView.as_view(), name='medicine_detail'),
    path('types/', MedicineTypeListView.as_view(), name='medicine_types'),
    path('interactions/', DrugInteractionListCreateView.as_view(), name='drug_interaction_list'),
    path('interactions/<int:pk>/', DrugInteractionRetrieveUpdateDestroyView.as_view(), name='drug_interaction_detail'),
    path('check-interactions/', InteractionCheckView.as_view(), name='check_interactions'),
    path('csv-import/', MedicineCSVImportView.as_view(), name='medicine_csv_import'),
    path('csv-export/', MedicineCSVExportView.as_view(), name='medicine_csv_export'),
]
