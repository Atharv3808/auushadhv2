import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from .models import Notification, NotificationPreference

logger = logging.getLogger(__name__)


def _prefs_for(user):
    pref, _ = NotificationPreference.objects.get_or_create(user=user)
    return pref


def notify(user, event, title, message, notif_type='INFO', email_subject=None):
    """Creates an in-app Notification (respecting per-event preferences) and optionally emails the user.

    Failed email sends are swallowed here rather than raising — Celery isn't wired in this
    deployment, so retry-with-backoff isn't available; the in-app notification is the
    guaranteed delivery path and email is best-effort.
    """
    prefs = _prefs_for(user)

    if prefs.allows(event, 'in_app'):
        Notification.objects.create(user=user, type=notif_type, event=event, title=title, message=message)
        _push_realtime(user, event, title, message, notif_type)

    if prefs.allows(event, 'email'):
        try:
            subject = email_subject or title
            html = f"""
<html><body style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px 24px;color:#1E293B">
<div style="background:#2563EB;border-radius:12px;padding:20px 24px;margin-bottom:28px">
  <h1 style="color:#fff;font-size:20px;margin:0">Auushadh Healthcare</h1>
</div>
<h2 style="font-size:17px;margin:0 0 12px">{subject}</h2>
<p style="color:#475569;line-height:1.6">{message}</p>
<hr style="border:none;border-top:1px solid #E2E8F0;margin:24px 0">
<p style="font-size:12px;color:#94A3B8">Auushadh Healthcare Solutions</p>
</body></html>"""
            msg = EmailMultiAlternatives(
                subject=subject,
                body=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[user.email],
            )
            msg.attach_alternative(html, 'text/html')
            msg.send()
        except Exception as exc:
            logger.warning('Notification email failed for user %s (%s): %s', user.id, event, exc)


def _push_realtime(user, event, title, message, notif_type):
    try:
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync
        layer = get_channel_layer()
        if layer is None:
            return
        async_to_sync(layer.group_send)(
            f"user_{user.id}",
            {
                "type": "notify",
                "payload": {"event": event, "title": title, "message": message, "notif_type": notif_type},
            },
        )
    except Exception:
        pass
