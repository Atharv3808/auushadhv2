from django.urls import path
from .views import (
    PrescriptionListCreateView,
    PrescriptionRetrieveUpdateDestroyView,
    PrescriptionVerifyView,
    PrescriptionItemListCreateView,
    PrescriptionItemRetrieveUpdateDestroyView,
    PrescriptionTemplateListCreateView,
    PrescriptionTemplateRetrieveUpdateDestroyView,
    PrescriptionTemplateItemListCreateView,
    PrescriptionTemplateItemRetrieveUpdateDestroyView,
    PrescriptionApplyTemplateView,
    SaveAsTemplateView,
    ReusePrescriptionView,
    DoctorAnalyticsView,
)


urlpatterns = [
    path('', PrescriptionListCreateView.as_view(), name='prescription_list'),
    path('analytics/', DoctorAnalyticsView.as_view(), name='doctor_analytics'),
    path('verify/<str:prescription_number>/', PrescriptionVerifyView.as_view(), name='prescription_verify'),
    path('<int:pk>/', PrescriptionRetrieveUpdateDestroyView.as_view(), name='prescription_detail'),
    path('<int:pk>/save-as-template/', SaveAsTemplateView.as_view(), name='prescription_save_as_template'),
    path('<int:pk>/reuse/', ReusePrescriptionView.as_view(), name='prescription_reuse'),
    path('items/', PrescriptionItemListCreateView.as_view(), name='prescription_item_list'),
    path('items/<int:pk>/', PrescriptionItemRetrieveUpdateDestroyView.as_view(), name='prescription_item_detail'),
    path('templates/', PrescriptionTemplateListCreateView.as_view(), name='prescription_template_list'),
    path('templates/<int:pk>/', PrescriptionTemplateRetrieveUpdateDestroyView.as_view(), name='prescription_template_detail'),
    path('templates/<int:pk>/apply/', PrescriptionApplyTemplateView.as_view(), name='prescription_template_apply'),
    path('templates/items/', PrescriptionTemplateItemListCreateView.as_view(), name='prescription_template_item_list'),
    path('templates/items/<int:pk>/', PrescriptionTemplateItemRetrieveUpdateDestroyView.as_view(), name='prescription_template_item_detail'),
]
