from celery import shared_task
import logging

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def generate_pdf_async(self, prescription_id: int) -> None:
    """Generate prescription PDF in a background Celery worker."""
    try:
        from .models import Prescription
        from .services import generate_prescription_pdf
        prescription = Prescription.objects.select_related(
            'doctor__doctor_profile__clinic', 'patient'
        ).get(pk=prescription_id)
        generate_prescription_pdf(prescription)
        logger.info('PDF generated for prescription %s', prescription_id)
    except Exception as exc:
        logger.warning('PDF generation failed for %s: %s', prescription_id, exc)
        raise self.retry(exc=exc)
