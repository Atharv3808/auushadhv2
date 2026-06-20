import csv
import io
from decimal import Decimal, InvalidOperation

from .models import Medicine

CSV_COLUMNS = [
    'name', 'price', 'is_discontinued', 'manufacturer_name',
    'type', 'pack_size_label', 'short_composition1', 'short_composition2',
]

COLUMN_ALIASES = {
    'price(₹)': 'price',
    'price (₹)': 'price',
}


def _bool(value):
    return str(value).strip().lower() in ('1', 'true', 'yes', 'y')


def _decimal(value):
    try:
        return Decimal(str(value).strip())
    except (InvalidOperation, ValueError):
        return None


def _normalize_headers(fieldnames):
    result = {}
    for raw in (fieldnames or []):
        normalized = raw.strip().lower()
        canonical = COLUMN_ALIASES.get(normalized, normalized)
        result[raw] = canonical
    return result


def import_csv(file_obj):
    decoded = io.TextIOWrapper(file_obj, encoding='utf-8')
    reader = csv.DictReader(decoded)

    header_map = _normalize_headers(reader.fieldnames)
    canonical_names = list(header_map.values())

    if 'name' not in canonical_names:
        return {'created': 0, 'errors': [{'row': 0, 'error': 'Missing required column: name'}]}

    created, errors = 0, []
    for index, raw_row in enumerate(reader, start=2):
        row = {header_map[k]: v for k, v in raw_row.items() if k in header_map}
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
