from celery import shared_task
from django.core.mail import send_mail

from accounts.models import User


@shared_task
def send_approval_email(user_id):
    user = User.objects.filter(pk=user_id).first()
    if user is None:
        return
    send_mail(
        subject="Your AirBooking account is approved",
        message=f"Hi {user.username},\n\nYour account has been approved. You can now log in and book flights.\n\n- AirBooking",
        from_email=None,   # uses DEFAULT_FROM_EMAIL
        recipient_list=[user.email],
    )