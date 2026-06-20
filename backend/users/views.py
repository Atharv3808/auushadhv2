from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError
from audits.utils import log_action
from notifications.utils import notify
from .models import User, DoctorProfile, Clinic
from .serializers import (
    UserSerializer,
    DoctorProfileSerializer,
    ClinicSerializer,
    RegistrationSerializer,
    CustomTokenObtainPairSerializer,
    ForgotPasswordSerializer,
    ResetPasswordSerializer,
)


class AuthRateThrottle(AnonRateThrottle):
    scope = 'auth'


class ChangePasswordView(APIView):
    """Authenticated user changes their own password."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        old_password = request.data.get('old_password', '')
        new_password = request.data.get('new_password', '')

        if not user.check_password(old_password):
            return Response({'old_password': ['Incorrect password.']}, status=status.HTTP_400_BAD_REQUEST)
        if len(new_password) < 8:
            return Response({'new_password': ['Password must be at least 8 characters.']}, status=status.HTTP_400_BAD_REQUEST)
        if old_password == new_password:
            return Response({'new_password': ['New password must differ from current password.']}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save(update_fields=['password'])
        log_action(user, 'PASSWORD_CHANGED', request, {})
        return Response(status=status.HTTP_204_NO_CONTENT)


class ResendVerificationView(APIView):
    """Resend email verification link for the authenticated user (rate-limited to once per 60 s)."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        if user.email_verified:
            return Response({'detail': 'Email is already verified.'}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        if user.email_verification_sent_at and (now - user.email_verification_sent_at).total_seconds() < 60:
            return Response({'detail': 'Please wait before requesting another verification email.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)

        import secrets
        from django.core.mail import send_mail
        from django.conf import settings as django_settings

        token = secrets.token_urlsafe(32)
        user.email_verification_token = token
        user.email_verification_sent_at = now
        user.save(update_fields=['email_verification_token', 'email_verification_sent_at'])

        verify_url = f"{django_settings.FRONTEND_URL}/verify-email/{token}"
        try:
            send_mail(
                subject='Verify your Auushadh email',
                message=f'Click to verify: {verify_url}',
                from_email=django_settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
        except Exception:
            pass

        log_action(user, 'VERIFICATION_EMAIL_RESENT', request, {})
        return Response({'detail': 'Verification email sent.'}, status=status.HTTP_200_OK)


class RegistrationView(generics.CreateAPIView):
    serializer_class = RegistrationSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_action(user, 'DOCTOR_REGISTERED', request, {'email': user.email})
        for admin in User.objects.filter(role='ADMIN'):
            notify(admin, 'NEW_REGISTRATION', 'New doctor registration',
                   f"{user.username} ({user.email}) has registered and is awaiting approval.", 'INFO')
        return Response({
            "message": "Registration successful. Waiting for admin approval.",
            "user": UserSerializer(user).data
        }, status=status.HTTP_201_CREATED)


class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    throttle_classes = [AuthRateThrottle]


class LogoutView(APIView):
    """Blacklists the presented refresh token immediately, rather than waiting for its natural rotation/expiry."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh = request.data.get('refresh')
        if not refresh:
            return Response({"detail": "refresh token required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            token = RefreshToken(refresh)
            token.blacklist()
        except TokenError:
            return Response({"detail": "Invalid token."}, status=status.HTTP_400_BAD_REQUEST)
        log_action(request.user, 'LOGOUT', request, {})
        return Response(status=status.HTTP_204_NO_CONTENT)


class ForgotPasswordView(generics.GenericAPIView):
    serializer_class = ForgotPasswordSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "If that email is registered, a reset link has been sent."})


class ResetPasswordView(generics.GenericAPIView):
    serializer_class = ResetPasswordSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_action(user, 'PASSWORD_RESET', request, {})
        return Response({"detail": "Password reset successfully."})


class EmailVerificationView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, token):
        user = User.objects.filter(email_verification_token=token).first()
        if not user:
            return Response({"detail": "Invalid or expired verification link."}, status=status.HTTP_400_BAD_REQUEST)
        ttl = timezone.timedelta(hours=24)
        if not user.email_verification_sent_at or timezone.now() - user.email_verification_sent_at > ttl:
            return Response({"detail": "Verification link has expired."}, status=status.HTTP_400_BAD_REQUEST)
        user.email_verified = True
        user.email_verification_token = None
        user.save(update_fields=['email_verified', 'email_verification_token'])
        log_action(user, 'EMAIL_VERIFIED', request, {})
        return Response({"detail": "Email verified successfully."})


class CurrentUserView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class AdminStatsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role != 'ADMIN':
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
        from patients.models import Patient
        from prescriptions.models import Prescription
        return Response({
            "total_doctors": User.objects.filter(role='DOCTOR').count(),
            "pending_approvals": User.objects.filter(role='DOCTOR', approval_status='PENDING').count(),
            "total_patients": Patient.objects.count(),
            "total_prescriptions": Prescription.objects.count(),
        })


class AdminAnalyticsView(APIView):
    """Admin-level analytics (Section 14): platform growth, medicine trends, doctor activity."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role != 'ADMIN':
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
        from datetime import timedelta
        from django.db.models import Count
        from django.db.models.functions import TruncDate
        from django.utils import timezone as tz
        from prescriptions.models import Prescription, PrescriptionItem

        thirty_days_ago = tz.now() - timedelta(days=30)
        recent = Prescription.objects.filter(is_draft=False, created_at__gte=thirty_days_ago)

        growth = (
            recent.annotate(day=TruncDate('created_at'))
            .values('day').annotate(count=Count('id')).order_by('day')
        )

        medicine_trends = (
            PrescriptionItem.objects.filter(prescription__is_draft=False, prescription__created_at__gte=thirty_days_ago)
            .values('medicine__name').annotate(count=Count('id')).order_by('-count')[:10]
        )

        doctor_activity = (
            recent.values('doctor__username').annotate(count=Count('id')).order_by('-count')[:10]
        )

        return Response({
            'growth': [{'date': str(g['day']), 'count': g['count']} for g in growth],
            'medicine_trends': [{'name': m['medicine__name'], 'count': m['count']} for m in medicine_trends],
            'doctor_activity': [{'doctor': d['doctor__username'], 'count': d['count']} for d in doctor_activity],
        })


class DoctorProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = DoctorProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return DoctorProfile.objects.get(user=self.request.user)


class DoctorListView(generics.ListAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if self.request.user.role == 'ADMIN':
            return User.objects.filter(role='DOCTOR')
        return User.objects.filter(id=self.request.user.id)


class AdminVerifyDoctorEmailView(APIView):
    """Admin-only manual override for doctors who can't complete self-service email verification."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if request.user.role != 'ADMIN':
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
        doctor = User.objects.filter(pk=pk, role='DOCTOR').first()
        if not doctor:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        doctor.email_verified = True
        doctor.email_verification_token = None
        doctor.save(update_fields=['email_verified', 'email_verification_token'])
        log_action(request.user, 'DOCTOR_EMAIL_MANUALLY_VERIFIED', request, {'doctor_id': doctor.id})
        return Response(UserSerializer(doctor).data)


class DoctorApprovalView(generics.UpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = User.objects.filter(role='DOCTOR')

    def update(self, request, *args, **kwargs):
        if request.user.role != 'ADMIN':
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
        status_value = request.data.get('approval_status')
        if status_value not in dict(User.APPROVAL_CHOICES):
            return Response({"detail": "Invalid approval_status."}, status=status.HTTP_400_BAD_REQUEST)
        user = self.get_object()
        if status_value == 'APPROVED' and not user.email_verified:
            return Response({"detail": "Doctor must verify their email before approval."}, status=status.HTTP_400_BAD_REQUEST)
        user.approval_status = status_value
        user.is_approved = status_value == 'APPROVED'
        user.save()
        log_action(request.user, 'DOCTOR_APPROVAL_CHANGED', request, {'doctor_id': user.id, 'approval_status': status_value})
        if status_value == 'APPROVED':
            notify(user, 'DOCTOR_APPROVED', 'Your account has been approved',
                   'An admin has approved your Auooshadh account. You can now log in.', 'SUCCESS')
        elif status_value == 'REJECTED':
            notify(user, 'DOCTOR_REJECTED', 'Your registration was rejected',
                   'An admin has rejected your Auooshadh registration. Contact support for details.', 'ERROR')
        return Response(UserSerializer(user).data)


class ClinicProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ClinicSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user.doctor_profile.clinic

    def update(self, request, *args, **kwargs):
        if not self.request.user.doctor_profile.is_clinic_owner:
            return Response({"detail": "Only the clinic owner can edit clinic profile."}, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)
