import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'auooshadh.settings')
django.setup()
from users.models import User
u = User.objects.get(email='admin@example.com')
print(f"email={u.email}")
print(f"role={u.role}")
print(f"is_approved={u.is_approved}")
print(f"approval_status={u.approval_status}")
print(f"email_verified={u.email_verified}")
print(f"is_active={u.is_active}")
print(f"failed_login_attempts={u.failed_login_attempts}")
print(f"locked_until={u.locked_until}")
print(f"password starts with: {u.password[:30]}")
