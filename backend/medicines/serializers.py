from django.db import models
from rest_framework import serializers
from .models import Medicine, DrugInteraction


class MedicineSerializer(serializers.ModelSerializer):
    class Meta:
        model = Medicine
        fields = '__all__'


class DrugInteractionSerializer(serializers.ModelSerializer):
    class Meta:
        model = DrugInteraction
        fields = '__all__'

    def validate(self, attrs):
        drug_a = attrs.get('drug_a', getattr(self.instance, 'drug_a', None))
        drug_b = attrs.get('drug_b', getattr(self.instance, 'drug_b', None))
        if drug_a == drug_b:
            raise serializers.ValidationError("A drug cannot interact with itself.")
        qs = DrugInteraction.objects.filter(
            models.Q(drug_a=drug_a, drug_b=drug_b) | models.Q(drug_a=drug_b, drug_b=drug_a)
        )
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("An interaction record for this drug pair already exists.")
        return attrs
