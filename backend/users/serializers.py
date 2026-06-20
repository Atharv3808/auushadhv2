import logging
import secrets

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone
from rest_framework import serializers

logger = logging.getLogger(__name__)
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User, DoctorProfile, Clinic


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'role', 'is_approved', 'approval_status', 'email_verified']


class ClinicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Clinic
        fields = ['id', 'name', 'address', 'contact_number', 'logo', 'registration_number']


class DoctorProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    clinic = ClinicSerializer(read_only=True)

    class Meta:
        model = DoctorProfile
        fields = [
            'id', 'user', 'clinic', 'is_clinic_owner', 'phone', 'license_number',
            'qualifications', 'mci_number', 'specialization', 'signature',
            'theme_preference', 'created_at', 'updated_at',
        ]
        read_only_fields = ['is_clinic_owner']


class RegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    phone = serializers.CharField(write_only=True)
    license_number = serializers.CharField(write_only=True)
    qualifications = serializers.CharField(write_only=True)
    mci_number = serializers.CharField(write_only=True)
    specialization = serializers.CharField(write_only=True)
    clinic_name = serializers.CharField(write_only=True)
    clinic_address = serializers.CharField(write_only=True)
    clinic_contact_number = serializers.CharField(write_only=True)
    clinic_registration_number = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            'username', 'email', 'password', 'phone', 'license_number',
            'qualifications', 'mci_number', 'specialization',
            'clinic_name', 'clinic_address', 'clinic_contact_number', 'clinic_registration_number',
        ]

    def create(self, validated_data):
        clinic = Clinic.objects.create(
            name=validated_data.pop('clinic_name'),
            address=validated_data.pop('clinic_address'),
            contact_number=validated_data.pop('clinic_contact_number'),
            registration_number=validated_data.pop('clinic_registration_number', ''),
        )
        doctor_fields = {
            'phone': validated_data.pop('phone'),
            'license_number': validated_data.pop('license_number'),
            'qualifications': validated_data.pop('qualifications'),
            'mci_number': validated_data.pop('mci_number'),
            'specialization': validated_data.pop('specialization'),
        }
        password = validated_data.pop('password')
        user = User.objects.create_user(**validated_data)
        user.set_password(password)
        user.email_verification_token = secrets.token_urlsafe(32)
        user.email_verification_sent_at = timezone.now()
        user.save()
        DoctorProfile.objects.create(user=user, clinic=clinic, is_clinic_owner=True, **doctor_fields)
        try:
            send_verification_email(user)
        except Exception as exc:
            logger.error('Failed to send verification email to %s: %s', user.email, exc)
        return user


def _send_html_mail(subject: str, text_body: str, html_body: str, to: str) -> None:
    msg = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[to],
    )
    msg.attach_alternative(html_body, 'text/html')
    msg.send()


def send_verification_email(user) -> None:
    verify_url = f"{settings.FRONTEND_BASE_URL}/verify-email/{user.email_verification_token}"
    ttl = settings.EMAIL_VERIFICATION_TOKEN_TTL_HOURS
    text = (
        f"Hello {user.username},\n\n"
        f"Please verify your Auushadh account by visiting:\n{verify_url}\n\n"
        f"This link expires in {ttl} hours.\n\nAuushadh Healthcare"
    )
    html = f"""
<html><body style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px 24px;color:#1E293B">
<div style="background:#2563EB;border-radius:12px;padding:20px 24px;margin-bottom:28px">
  <h1 style="color:#fff;font-size:20px;margin:0">Auushadh Healthcare</h1>
</div>
<h2 style="font-size:18px;margin:0 0 12px">Verify your email address</h2>
<p style="color:#475569;line-height:1.6">Hello <strong>{user.username}</strong>,<br><br>
Click the button below to verify your Auushadh account. This link expires in <strong>{ttl} hours</strong>.</p>
<a href="{verify_url}" style="display:inline-block;margin:20px 0;padding:12px 28px;background:#2563EB;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">
  Verify Email
</a>
<p style="font-size:12px;color:#94A3B8;margin-top:24px">
  Or copy this link: <a href="{verify_url}" style="color:#2563EB">{verify_url}</a>
</p>
<hr style="border:none;border-top:1px solid #E2E8F0;margin:24px 0">
<p style="font-size:12px;color:#94A3B8">Auushadh Healthcare Solutions &middot; If you didn't register, ignore this email.</p>
</body></html>"""
    _send_html_mail(f"Verify your Auushadh account", text, html, user.email)


def send_password_reset_email(user) -> None:
    reset_url = f"{settings.FRONTEND_BASE_URL}/reset-password/{user.password_reset_token}"
    ttl = settings.PASSWORD_RESET_TOKEN_TTL_HOURS
    text = (
        f"Hello {user.username},\n\n"
        f"Reset your password here:\n{reset_url}\n\n"
        f"This link expires in {ttl} hour(s). If you didn't request this, ignore this email.\n\nAuushadh Healthcare"
    )
    html = f"""
<html><body style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px 24px;color:#1E293B">
<div style="background:#2563EB;border-radius:12px;padding:20px 24px;margin-bottom:28px">
  <h1 style="color:#fff;font-size:20px;margin:0">Auushadh Healthcare</h1>
</div>
<h2 style="font-size:18px;margin:0 0 12px">Reset your password</h2>
<p style="color:#475569;line-height:1.6">Hello <strong>{user.username}</strong>,<br><br>
We received a request to reset your password. Click below — this link expires in <strong>{ttl} hour(s)</strong>.</p>
<a href="{reset_url}" style="display:inline-block;margin:20px 0;padding:12px 28px;background:#2563EB;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">
  Reset Password
</a>
<p style="font-size:12px;color:#94A3B8;margin-top:24px">
  Or copy: <a href="{reset_url}" style="color:#2563EB">{reset_url}</a>
</p>
<hr style="border:none;border-top:1px solid #E2E8F0;margin:24px 0">
<p style="font-size:12px;color:#94A3B8">Auushadh Healthcare Solutions &middot; If you didn't request this, you can safely ignore this email.</p>
</body></html>"""
    _send_html_mail("Reset your Auushadh password", text, html, user.email)


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def save(self):
        user = User.objects.filter(email=self.validated_data['email']).first()
        if user:
            user.password_reset_token = secrets.token_urlsafe(32)
            user.password_reset_sent_at = timezone.now()
            user.save(update_fields=['password_reset_token', 'password_reset_sent_at'])
            send_password_reset_email(user)
        # Always behave the same way regardless of whether the email exists, to avoid leaking registered emails.
        return user


class ResetPasswordSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(min_length=8)

    def validate_token(self, token):
        user = User.objects.filter(password_reset_token=token).first()
        if not user:
            raise serializers.ValidationError("Invalid or expired reset link.")
        ttl = timezone.timedelta(hours=settings.PASSWORD_RESET_TOKEN_TTL_HOURS)
        if not user.password_reset_sent_at or timezone.now() - user.password_reset_sent_at > ttl:
            raise serializers.ValidationError("Reset link has expired.")
        self._user = user
        return token

    def save(self):
        user = self._user
        user.set_password(self.validated_data['password'])
        user.password_reset_token = None
        user.password_reset_sent_at = None
        user.save()
        return user


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = User.EMAIL_FIELD

    def validate(self, attrs):
        email = attrs.get(self.username_field)
        user = User.objects.filter(email=email).first()

        if user and user.locked_until and timezone.now() < user.locked_until:
            raise AuthenticationFailed(
                f"Account locked due to repeated failed login attempts. Try again after {user.locked_until.isoformat()}."
            )

        try:
            data = super().validate(attrs)
        except AuthenticationFailed:
            if user:
                user.failed_login_attempts += 1
                if user.failed_login_attempts >= settings.ACCOUNT_LOCKOUT_THRESHOLD:
                    user.lockout_count += 1
                    lockout_minutes = settings.ACCOUNT_LOCKOUT_BASE_MINUTES * (2 ** min(user.lockout_count - 1, 4))
                    user.locked_until = timezone.now() + timezone.timedelta(minutes=lockout_minutes)
                    user.failed_login_attempts = 0
                user.save(update_fields=['failed_login_attempts', 'lockout_count', 'locked_until'])
            raise

        if user.failed_login_attempts or user.locked_until:
            user.failed_login_attempts = 0
            user.locked_until = None
            user.save(update_fields=['failed_login_attempts', 'locked_until'])

        if user.approval_status != 'APPROVED':
            raise serializers.ValidationError("Account not approved by admin.")
        return data
