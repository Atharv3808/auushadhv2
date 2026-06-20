from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('medicines', '0003_druginteraction_drug_interaction_distinct_drugs'),
    ]

    operations = [
        migrations.AddIndex(
            model_name='druginteraction',
            index=models.Index(fields=['drug_a', 'drug_b'], name='ddi_drug_a_b_idx'),
        ),
        migrations.AddIndex(
            model_name='druginteraction',
            index=models.Index(fields=['drug_b', 'drug_a'], name='ddi_drug_b_a_idx'),
        ),
    ]
