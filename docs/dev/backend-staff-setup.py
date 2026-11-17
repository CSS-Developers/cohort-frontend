# Local development only: creates (or resets) an admin account with a confirmed authenticator device,
# so the staff app can be signed into against a local backend. Run inside the backend container:
#   python manage.py shell < backend-staff-setup.py
# A fresh random password and authenticator secret are generated on every run and printed once.
# Nothing here is a shared credential, and the script refuses to run unless DEBUG is on.
import base64
import secrets

from django.conf import settings
from django.utils import timezone
from django_otp.plugins.otp_totp.models import TOTPDevice
from apps.accounts.models import RoleAssignment, User

if not settings.DEBUG:
    raise SystemExit("Refusing to create a test staff account: DEBUG is off (this is not a local database).")

email = "admin.tester@example.com"
password = secrets.token_urlsafe(18)
key = secrets.token_bytes(20)

user = User.objects.filter(email=email).first() or User.objects.create_user(email=email, password=password)
user.set_password(password)
user.name = "Admin Tester"
user.status = User.Status.ACTIVE
user.email_verified_at = user.email_verified_at or timezone.now()
user.two_factor_enabled = True
user.save()
RoleAssignment.objects.get_or_create(user=user, role="admin", scope={})
TOTPDevice.objects.filter(user=user).delete()
TOTPDevice.objects.create(user=user, name="default", confirmed=True, key=key.hex())

print("staff user ready:", user.email, [r.role for r in user.role_assignments.all()])
print("password:", password)
print("authenticator secret (add to an authenticator app):", base64.b32encode(key).decode())
