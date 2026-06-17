import csv
import io
from decimal import Decimal, InvalidOperation

from .models import Medicine

CSV_COLUMNS = [
    'name', 'price', 'is_discontinued', 'manufacturer_name',
    'type', 'pack_size_label', 'short_composition1', 'short_composition2',
]


def _bool(value):
    return str(value).strip().lower() in ('1', 'true', 'yes', 'y')


def _decimal(value):
    try:
        return Decimal(str(value).strip())
    except (InvalidOperation, ValueError):
        return None


def import_csv(file_obj):
    decoded = io.TextIOWrapper(file_obj, encoding='utf-8')
    reader = csv.DictReader(decoded)
    created, errors = 0, []

    missing_columns = [c for c in ('name',) if c not in (reader.fieldnames or [])]
    if missing_columns:
        return {'created': 0, 'errors': [{'row': 0, 'error': f"Missing required column(s): {', '.join(missing_columns)}"}]}

    for index, row in enumerate(reader, start=2):
        try:
            name = row.get('name', '').strip()
            if not name:
                raise ValueError("name is required")
            price_raw = row.get('price', '').strip()
            Medicine.objects.create(
                name=name,
                price=_decimal(price_raw) if price_raw else None,
                is_discontinued=_bool(row.get('is_discontinued')),
                manufacturer_name=(row.get('manufacturer_name') or '').strip(),
                type=(row.get('type') or '').strip(),
                pack_size_label=(row.get('pack_size_label') or '').strip(),
                short_composition1=(row.get('short_composition1') or '').strip(),
                short_composition2=(row.get('short_composition2') or '').strip(),
            )
            created += 1
        except Exception as exc:
            errors.append({'row': index, 'error': str(exc)})

    return {'created': created, 'errors': errors}


def export_csv():
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=CSV_COLUMNS)
    writer.writeheader()
    for medicine in Medicine.objects.all().iterator(chunk_size=2000):
        writer.writerow({
            'name': medicine.name,
            'price': str(medicine.price) if medicine.price is not None else '',
            'is_discontinued': medicine.is_discontinued,
            'manufacturer_name': medicine.manufacturer_name,
            'type': medicine.type,
            'pack_size_label': medicine.pack_size_label,
            'short_composition1': medicine.short_composition1,
            'short_composition2': medicine.short_composition2,
        })
    return buffer.getvalue()
