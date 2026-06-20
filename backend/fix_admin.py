import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'auooshadh.settings')
django.setup()
from users.models import User
u = User.objects.get(username='admin')
u.role = 'ADMIN'
u.is_approved = True
u.email_verified = True
u.approval_status = 'APPROVED'
u.save()
print(f'Updated: email={u.email}, role={u.role}, is_approved={u.is_approved}, email_verified={u.email_verified}')
