import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'auooshadh.settings')
django.setup()
from users.models import User
u = User.objects.get(email='admin@example.com')
u.set_password('admin123')
u.save()
print(f"Password reset. Hasher: {u.password[:20]}")
# Verify
from django.contrib.auth import authenticate
result = authenticate(email='admin@example.com', password='admin123')
print(f"Auth check: {result}")
