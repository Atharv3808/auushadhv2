from django.core.validators import FileExtensionValidator
from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils.translation import gettext_lazy as _


def validate_image_size(file):
    max_size_mb = 2
    if file.size > max_size_mb * 1024 * 1024:
        from django.core.exceptions import ValidationError
        raise ValidationError(f"File too large. Max size is {max_size_mb}MB.")


IMAGE_VALIDATORS = [
    FileExtensionValidator(allowed_extensions=['jpg', 'jpeg', 'png', 'webp']),
    validate_image_size,
]


class User(AbstractUser):
    ROLE_CHOICES = [
        ('ADMIN', 'Admin'),
        ('DOCTOR', 'Doctor'),
    ]
    APPROVAL_CHOICES = [
        ('PENDING', 'Pending'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
        ('SUSPENDED', 'Suspended'),
    ]
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='DOCTOR')
    email = models.EmailField(unique=True)
    is_approved = models.BooleanField(default=False)
    approval_status = models.CharField(max_length=10, choices=APPROVAL_CHOICES, default='PENDING')
    email_verified = models.BooleanField(default=False)
    email_verification_token = models.CharField(max_length=64, blank=True, null=True)
    email_verification_sent_at = models.DateTimeField(null=True, blank=True)
    failed_login_attempts = models.PositiveSmallIntegerField(default=0)
    lockout_count = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    password_reset_token = models.CharField(max_length=64, blank=True, null=True)
    password_reset_sent_at = models.DateTimeField(null=True, blank=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    # Override username field to allow more characters (including spaces)
    username = models.CharField(
        _("username"),
        max_length=150,
        help_text=_("Required. 150 characters or fewer. Letters, digits and @/./+/-/_ and spaces only."),
        validators=[],
        error_messages={
            "unique": _("A user with that username already exists."),
        },
    )


class Clinic(models.Model):
    name = models.CharField(max_length=150)
    address = models.TextField()
    contact_number = models.CharField(max_length=15)
    logo = models.ImageField(upload_to='clinic_logos/', blank=True, null=True, validators=IMAGE_VALIDATORS)
    registration_number = models.CharField(max_length=50, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class DoctorProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='doctor_profile')
    clinic = models.ForeignKey(Clinic, on_delete=models.CASCADE, related_name='doctors')
    is_clinic_owner = models.BooleanField(default=True)
    phone = models.CharField(max_length=15)
    license_number = models.CharField(max_length=50, unique=True)
    qualifications = models.TextField()
    mci_number = models.CharField(max_length=50, unique=True)
    specialization = models.CharField(max_length=100)
    signature = models.ImageField(upload_to='signatures/', blank=True, null=True, validators=IMAGE_VALIDATORS)
    theme_preference = models.CharField(max_length=20, default='light')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
