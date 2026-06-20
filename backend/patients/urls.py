from django.urls import path
from .views import (
    PatientListCreateView,
    PatientRetrieveUpdateDestroyView,
    PatientErasureRequestView,
    PatientAnonymizeView,
    PatientDataExportView,
)


urlpatterns = [
    path('', PatientListCreateView.as_view(), name='patient_list'),
    path('<int:pk>/', PatientRetrieveUpdateDestroyView.as_view(), name='patient_detail'),
    path('<int:pk>/request-erasure/', PatientErasureRequestView.as_view(), name='patient_request_erasure'),
    path('<int:pk>/anonymize/', PatientAnonymizeView.as_view(), name='patient_anonymize'),
    path('<int:pk>/export/', PatientDataExportView.as_view(), name='patient-export'),
]
