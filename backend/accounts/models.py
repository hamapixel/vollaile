from django.conf import settings
from django.db import models


class Exploitation(models.Model):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="exploitation")
    name = models.CharField(max_length=150)
    locality = models.CharField(max_length=100, blank=True)
    activities = models.JSONField(default=list)
    document_settings = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
