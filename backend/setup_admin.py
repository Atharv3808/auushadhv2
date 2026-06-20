import django
import os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'auooshadh.settings')
django.setup()

from users.models import User

# Update our admin user
admin_user = User.objects.get(email='admin@admin.com')
admin_user.role = 'ADMIN'
admin_user.is_approved = True
admin_user.approval_status = 'APPROVED'
admin_user.email_verified = True
admin_user.save()

print("Admin user set up successfully!")
print(f"Email: {admin_user.email}")
print(f"Role: {admin_user.role}")
print(f"Approved: {admin_user.is_approved}")
