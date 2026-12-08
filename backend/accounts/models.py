from datetime import timedelta
from django.utils import timezone
from django.conf import settings
from django.db import models


def trial_end():
    return timezone.localdate()+timedelta(days=13)


class Exploitation(models.Model):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="exploitation")
    name = models.CharField(max_length=150)
    locality = models.CharField(max_length=100, blank=True)
    activities = models.JSONField(default=list)
    document_settings = models.JSONField(default=dict, blank=True)
    subscription_plan = models.CharField(max_length=16, choices=[("trial","Essai"),("monthly","Mensuel"),("annual","Annuel")], default="trial")
    access_until = models.DateField(default=trial_end)
    suspended = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def access_status(self):
        return "suspended" if self.suspended else "expired" if self.access_until < timezone.localdate() else "trial" if self.subscription_plan=="trial" else "active"

    @property
    def can_write(self):
        return self.access_status in {"trial","active"}

    def __str__(self):
        return self.name
