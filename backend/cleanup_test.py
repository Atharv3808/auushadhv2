import django
import os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'auooshadh.settings')
django.setup()

from users.models import User, Clinic

# Clean up test data
try:
    test_user = User.objects.get(email='test@doctor.com')
    test_clinic = test_user.doctor_profile.clinic
    test_user.delete()
    test_clinic.delete()
    print("Test user and clinic deleted successfully!")
except User.DoesNotExist:
    print("Test user not found!")
