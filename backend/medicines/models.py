from django.db import models


class Medicine(models.Model):
    generic_name = models.CharField(max_length=200)
    brand_names = models.JSONField(default=list, blank=True)
    category = models.CharField(max_length=100)
    default_dosage = models.CharField(max_length=100, blank=True, null=True)
    default_frequency = models.CharField(max_length=100, blank=True, null=True)
    default_duration = models.CharField(max_length=100, blank=True, null=True)
    contraindications = models.JSONField(default=list, blank=True)
    allergy_tags = models.JSONField(default=list, blank=True)
    schedule_h = models.BooleanField(default=False)
    schedule_h1 = models.BooleanField(default=False)
    is_generic = models.BooleanField(default=False)
    is_discontinued = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class DrugInteraction(models.Model):
    SEVERITY_CHOICES = [
        ('CRITICAL', 'Critical'),
        ('WARNING', 'Warning'),
        ('INFO', 'Info'),
        ('SAFE', 'Safe'),
    ]
    drug_a = models.ForeignKey(Medicine, on_delete=models.CASCADE, related_name='interactions_a')
    drug_b = models.ForeignKey(Medicine, on_delete=models.CASCADE, related_name='interactions_b')
    severity = models.CharField(max_length=10, choices=SEVERITY_CHOICES)
    mechanism = models.TextField(blank=True, null=True)
    recommendation = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=~models.Q(drug_a=models.F('drug_b')), name='drug_interaction_distinct_drugs'),
        ]
