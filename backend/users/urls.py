from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    RegistrationView,
    LoginView,
    LogoutView,
    EmailVerificationView,
    ForgotPasswordView,
    ResetPasswordView,
    CurrentUserView,
    AdminStatsView,
    AdminAnalyticsView,
    DoctorProfileView,
    DoctorListView,
    DoctorApprovalView,
    AdminVerifyDoctorEmailView,
    ClinicProfileView,
    ChangePasswordView,
    ResendVerificationView,
)


urlpatterns = [
    path('register/', RegistrationView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('verify-email/<str:token>/', EmailVerificationView.as_view(), name='verify_email'),
    path('forgot-password/', ForgotPasswordView.as_view(), name='forgot_password'),
    path('reset-password/', ResetPasswordView.as_view(), name='reset_password'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('me/', CurrentUserView.as_view(), name='current_user'),
    path('admin/stats/', AdminStatsView.as_view(), name='admin_stats'),
    path('admin/analytics/', AdminAnalyticsView.as_view(), name='admin_analytics'),
    path('profile/', DoctorProfileView.as_view(), name='profile'),
    path('clinic/', ClinicProfileView.as_view(), name='clinic_profile'),
    path('doctors/', DoctorListView.as_view(), name='doctor_list'),
    path('doctors/<int:pk>/approve/', DoctorApprovalView.as_view(), name='doctor_approve'),
    path('doctors/<int:pk>/verify-email/', AdminVerifyDoctorEmailView.as_view(), name='doctor_verify_email'),
    path('password/change/', ChangePasswordView.as_view(), name='password_change'),
    path('resend-verification/', ResendVerificationView.as_view(), name='resend_verification'),
]
