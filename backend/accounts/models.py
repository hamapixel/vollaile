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


class CommercialPlan(models.Model):
    code = models.CharField(max_length=16, primary_key=True)
    price = models.PositiveIntegerField(null=True, blank=True)


class SubscriptionDeposit(models.Model):
    exploitation = models.ForeignKey(Exploitation,on_delete=models.PROTECT,related_name="deposits")
    operator = models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.PROTECT)
    plan = models.CharField(max_length=16)
    amount = models.PositiveIntegerField()
    method = models.CharField(max_length=16)
    reference = models.CharField(max_length=100)
    access_until = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["method","reference"],name="unique_subscription_deposit_reference")]

class FarmWorker(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="farm_worker")
    exploitation = models.ForeignKey(Exploitation, on_delete=models.PROTECT, related_name="workers")
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    farm = models.ForeignKey("flocks.Farm", null=True, blank=True, on_delete=models.PROTECT, related_name="assigned_workers")
    house = models.ForeignKey("flocks.House", null=True, blank=True, on_delete=models.PROTECT, related_name="assigned_workers")
