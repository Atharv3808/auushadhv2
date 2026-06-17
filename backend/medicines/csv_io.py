import csv
import io

from .models import Medicine

CSV_COLUMNS = [
    'generic_name', 'brand_names', 'category', 'default_dosage', 'default_frequency',
    'default_duration', 'contraindications', 'allergy_tags', 'schedule_h', 'schedule_h1', 'is_generic',
]


def _split_list(value):
    return [v.strip() for v in (value or '').split(';') if v.strip()]


def _bool(value):
    return str(value).strip().lower() in ('1', 'true', 'yes', 'y')


def import_csv(file_obj):
    """Validates and imports medicines row by row, returning a per-row error report
    rather than failing the whole batch on one bad row (Section 8 requirement)."""
    decoded = io.TextIOWrapper(file_obj, encoding='utf-8')
    reader = csv.DictReader(decoded)
    created, errors = 0, []

    missing_columns = [c for c in ('generic_name', 'category') if c not in (reader.fieldnames or [])]
    if missing_columns:
        return {'created': 0, 'errors': [{'row': 0, 'error': f"Missing required column(s): {', '.join(missing_columns)}"}]}

    for index, row in enumerate(reader, start=2):  # row 1 is the header
        try:
            generic_name = row.get('generic_name', '').strip()
            category = row.get('category', '').strip()
            if not generic_name or not category:
                raise ValueError("generic_name and category are required")
            Medicine.objects.create(
                generic_name=generic_name,
                brand_names=_split_list(row.get('brand_names')),
                category=category,
                default_dosage=row.get('default_dosage') or None,
                default_frequency=row.get('default_frequency') or None,
                default_duration=row.get('default_duration') or None,
                contraindications=_split_list(row.get('contraindications')),
                allergy_tags=_split_list(row.get('allergy_tags')),
                schedule_h=_bool(row.get('schedule_h')),
                schedule_h1=_bool(row.get('schedule_h1')),
                is_generic=_bool(row.get('is_generic')),
            )
            created += 1
        except Exception as exc:
            errors.append({'row': index, 'error': str(exc)})

    return {'created': created, 'errors': errors}


def export_csv():
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=CSV_COLUMNS)
    writer.writeheader()
    for medicine in Medicine.objects.all():
        writer.writerow({
            'generic_name': medicine.generic_name,
            'brand_names': ';'.join(medicine.brand_names or []),
            'category': medicine.category,
            'default_dosage': medicine.default_dosage or '',
            'default_frequency': medicine.default_frequency or '',
            'default_duration': medicine.default_duration or '',
            'contraindications': ';'.join(medicine.contraindications or []),
            'allergy_tags': ';'.join(medicine.allergy_tags or []),
            'schedule_h': medicine.schedule_h,
            'schedule_h1': medicine.schedule_h1,
            'is_generic': medicine.is_generic,
        })
    return buffer.getvalue()
