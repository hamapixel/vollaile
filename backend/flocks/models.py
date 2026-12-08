from django.db import models
from django.utils import timezone
from accounts.models import Exploitation

KINDS = [("chair", "Poulets de chair"), ("pondeuses", "Poules pondeuses"), ("poussins", "Poussins")]


class Farm(models.Model):
    exploitation = models.ForeignKey(Exploitation, on_delete=models.PROTECT, related_name="farms")
    name = models.CharField(max_length=100)
    locality = models.CharField(max_length=100, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["exploitation", "name"], name="unique_farm_name")]


class House(models.Model):
    farm = models.ForeignKey(Farm, on_delete=models.PROTECT, related_name="houses")
    name = models.CharField(max_length=100)
    capacity = models.PositiveIntegerField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["farm", "name"], name="unique_house_name"),
            models.CheckConstraint(condition=models.Q(capacity__gt=0), name="house_capacity_positive"),
        ]


class Flock(models.Model):
    house = models.ForeignKey(House, on_delete=models.PROTECT, related_name="flocks")
    kind = models.CharField(max_length=16, choices=KINDS)
    strain = models.CharField(max_length=100, blank=True)
    arrival_date = models.DateField()
    arrival_age = models.PositiveIntegerField(default=0)
    initial_count = models.PositiveIntegerField()
    living_count = models.PositiveIntegerField()
    origin = models.CharField(max_length=120, blank=True)
    purchase_cost = models.PositiveBigIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def reference(self):
        return f"LOT-{self.arrival_date.year}-{self.pk:05d}"

    @property
    def age_days(self):
        return self.arrival_age + max(0, (timezone.localdate() - self.arrival_date).days)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(initial_count__gt=0), name="flock_initial_positive"),
            models.CheckConstraint(condition=models.Q(living_count__lte=models.F("initial_count")), name="flock_living_within_initial"),
            models.CheckConstraint(condition=models.Q(kind__in=["chair","pondeuses","poussins"]), name="flock_kind_valid"),
        ]
