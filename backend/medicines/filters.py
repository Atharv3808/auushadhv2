import django_filters
from .models import Medicine


class MedicineFilter(django_filters.FilterSet):
    type = django_filters.CharFilter(lookup_expr='icontains')
    manufacturer = django_filters.CharFilter(field_name='manufacturer_name', lookup_expr='icontains')
    is_discontinued = django_filters.BooleanFilter()

    class Meta:
        model = Medicine
        fields = ['type', 'is_discontinued']
