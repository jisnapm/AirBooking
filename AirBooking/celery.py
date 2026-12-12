import os
from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "AirBooking.settings")

app = Celery("AirBooking")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()