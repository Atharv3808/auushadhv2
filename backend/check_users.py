import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'auooshadh.settings')
django.setup()
from users.models import User
for u in User.objects.all():
    print(f"username={u.username}, email={u.email}, role={u.role}, is_approved={u.is_approved}")
