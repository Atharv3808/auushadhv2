from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('medicines', '0004_performance_indexes'),
    ]

    operations = [
        # Rename generic_name → name (preserves existing data)
        migrations.RenameField(
            model_name='medicine',
            old_name='generic_name',
            new_name='name',
        ),
        # Remove obsolete fields
        migrations.RemoveField(model_name='medicine', name='brand_names'),
        migrations.RemoveField(model_name='medicine', name='category'),
        migrations.RemoveField(model_name='medicine', name='default_dosage'),
        migrations.RemoveField(model_name='medicine', name='default_frequency'),
        migrations.RemoveField(model_name='medicine', name='default_duration'),
        migrations.RemoveField(model_name='medicine', name='contraindications'),
        migrations.RemoveField(model_name='medicine', name='allergy_tags'),
        migrations.RemoveField(model_name='medicine', name='schedule_h'),
        migrations.RemoveField(model_name='medicine', name='schedule_h1'),
        migrations.RemoveField(model_name='medicine', name='is_generic'),
        # Widen name field and add db_index
        migrations.AlterField(
            model_name='medicine',
            name='name',
            field=models.CharField(db_index=True, max_length=255),
        ),
        # Add new fields
        migrations.AddField(
            model_name='medicine',
            name='price',
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True),
        ),
        migrations.AddField(
            model_name='medicine',
            name='manufacturer_name',
            field=models.CharField(blank=True, default='', max_length=255),
        ),
        migrations.AddField(
            model_name='medicine',
            name='type',
            field=models.CharField(blank=True, default='', max_length=100),
        ),
        migrations.AddField(
            model_name='medicine',
            name='pack_size_label',
            field=models.CharField(blank=True, default='', max_length=255),
        ),
        migrations.AddField(
            model_name='medicine',
            name='short_composition1',
            field=models.CharField(blank=True, default='', max_length=500),
        ),
        migrations.AddField(
            model_name='medicine',
            name='short_composition2',
            field=models.CharField(blank=True, default='', max_length=500),
        ),
        # Composite indexes for filter performance at scale
        migrations.AddIndex(
            model_name='medicine',
            index=models.Index(fields=['manufacturer_name'], name='medicine_manufacturer_idx'),
        ),
        migrations.AddIndex(
            model_name='medicine',
            index=models.Index(fields=['type', 'is_discontinued'], name='medicine_type_disc_idx'),
        ),
    ]
