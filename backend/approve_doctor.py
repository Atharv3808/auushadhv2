import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'auooshadh.settings')
django.setup()
from users.models import User
u = User.objects.get(email='doctor@test.com')
u.is_approved = True
u.approval_status = 'APPROVED'
u.email_verified = True
u.save()
print(f"Approved: {u.email}, role={u.role}, approved={u.is_approved}")
