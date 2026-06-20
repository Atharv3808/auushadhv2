import base64
from datetime import timedelta
from io import BytesIO

import qrcode
from django.conf import settings
from django.core.files.base import ContentFile
from django.template.loader import render_to_string
from django.utils import timezone
try:
    from weasyprint import HTML as _WeasyHTML
    WEASYPRINT_AVAILABLE = True
except (OSError, ImportError, Exception):
    _WeasyHTML = None
    WEASYPRINT_AVAILABLE = False


def _qr_base64(prescription_number):
    verify_url = f"{settings.FRONTEND_BASE_URL}/verify/{prescription_number}"
    img = qrcode.make(verify_url)
    buffer = BytesIO()
    img.save(buffer, format='PNG')
    return base64.b64encode(buffer.getvalue()).decode('ascii')


def build_snapshot(prescription):
    """Captures doctor/clinic/patient/item data exactly as it was at finalize time.

    The Prescription model otherwise stores only live FKs, so without this, a later edit to a
    Patient's name or a Medicine's defaults would silently rewrite history when the API
    re-serializes an already-finalized prescription.
    """
    doctor_profile = prescription.doctor.doctor_profile
    clinic = doctor_profile.clinic
    patient = prescription.patient
    return {
        'doctor': {
            'username': prescription.doctor.username,
            'qualifications': doctor_profile.qualifications,
            'mci_number': doctor_profile.mci_number,
            'specialization': doctor_profile.specialization,
        },
        'clinic': {
            'name': clinic.name,
            'address': clinic.address,
            'contact_number': clinic.contact_number,
            'registration_number': clinic.registration_number,
        },
        'patient': {
            'name': patient.name,
            'age': patient.age,
            'gender': patient.gender,
            'allergies': patient.allergies,
            'chronic_conditions': patient.chronic_conditions,
        },
        'items': [
            {
                'medicine_name': item.medicine.name,
                'dosage': item.dosage,
                'frequency': item.frequency,
                'duration': item.duration,
                'notes': item.notes,
            }
            for item in prescription.items.select_related('medicine').all()
        ],
    }


def generate_prescription_pdf(prescription):
    doctor_profile = prescription.doctor.doctor_profile
    if not prescription.valid_until:
        prescription.valid_until = timezone.now().date() + timedelta(days=30)

    html_content = render_to_string('prescriptions/pdf.html', {
        'prescription': prescription,
        'patient': prescription.patient,
        'doctor': doctor_profile,
        'clinic': doctor_profile.clinic,
        'items': prescription.items.select_related('medicine').all(),
        'issue_date': prescription.created_at.strftime('%d %b %Y'),
        'valid_until': prescription.valid_until.strftime('%d %b %Y'),
        'qr_base64': _qr_base64(prescription.prescription_number),
    })

    if not WEASYPRINT_AVAILABLE:
        raise RuntimeError("PDF generation is unavailable on this system (WeasyPrint requires GTK/Pango).")
    pdf_bytes = _WeasyHTML(string=html_content).write_pdf()
    filename = f"{prescription.prescription_number}.pdf"
    prescription.pdf_file.save(filename, ContentFile(pdf_bytes), save=False)
    prescription.save(update_fields=['pdf_file', 'valid_until'])
    return prescription.pdf_file
