from django.db import models


class Medicine(models.Model):
    name = models.CharField(max_length=255, db_index=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    is_discontinued = models.BooleanField(default=False, db_index=True)
    manufacturer_name = models.CharField(max_length=255, blank=True, default='')
    type = models.CharField(max_length=100, blank=True, default='')
    pack_size_label = models.CharField(max_length=255, blank=True, default='')
    short_composition1 = models.CharField(max_length=500, blank=True, default='')
    short_composition2 = models.CharField(max_length=500, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['manufacturer_name'], name='medicine_manufacturer_idx'),
            models.Index(fields=['type', 'is_discontinued'], name='medicine_type_disc_idx'),
        ]

    def __str__(self):
        return self.name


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

    def save(self, *args, **kwargs):
        # Normalize ordering so (A,B) and (B,A) are treated as the same pair.
        if self.drug_a_id and self.drug_b_id and self.drug_a_id > self.drug_b_id:
            self.drug_a_id, self.drug_b_id = self.drug_b_id, self.drug_a_id
        super().save(*args, **kwargs)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=~models.Q(drug_a=models.F('drug_b')), name='drug_interaction_distinct_drugs'),
            models.UniqueConstraint(fields=['drug_a', 'drug_b'], name='drug_interaction_unique_pair'),
        ]
