from django.db import models
from users.models import User


class Notification(models.Model):
    TYPE_CHOICES = [
        ('INFO', 'Info'),
        ('SUCCESS', 'Success'),
        ('WARNING', 'Warning'),
        ('ERROR', 'Error'),
    ]
    EVENT_CHOICES = [
        ('DOCTOR_APPROVED', 'Doctor Approved'),
        ('DOCTOR_REJECTED', 'Doctor Rejected'),
        ('NEW_REGISTRATION', 'New Registration'),
        ('PRESCRIPTION_SHARED', 'Prescription Shared'),
        ('PRESCRIPTION_FINALIZED', 'Prescription Finalized'),
        ('DRAFT_SAVED', 'Draft Saved'),
        ('PLATFORM_MILESTONE', 'Platform Milestone'),
    ]
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    type = models.CharField(max_length=10, choices=TYPE_CHOICES, default='INFO')
    event = models.CharField(max_length=30, choices=EVENT_CHOICES, blank=True)
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class NotificationPreference(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='notification_preference')
    # Maps event key -> {"in_app": bool, "email": bool}. Missing keys default to both enabled.
    channel_prefs = models.JSONField(default=dict, blank=True)

    def allows(self, event, channel):
        return self.channel_prefs.get(event, {}).get(channel, True)
