from django.db import models
from django.conf import settings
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
    name = models.CharField(max_length=100, blank=True, default="")
    kind = models.CharField(max_length=16, choices=KINDS)
    strain = models.CharField(max_length=100, blank=True)
    arrival_date = models.DateField()
    arrival_age = models.PositiveIntegerField(default=0)
    sale_age = models.PositiveIntegerField(null=True, blank=True)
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


class DailyRecord(models.Model):
    flock = models.ForeignKey(Flock, on_delete=models.PROTECT, related_name="daily_records")
    day = models.DateField()
    eggs = models.PositiveIntegerField(default=0)
    broken = models.PositiveIntegerField(default=0)
    feed_grams = models.PositiveBigIntegerField(default=0)
    feed_item = models.ForeignKey("StockItem", null=True, blank=True, on_delete=models.PROTECT, related_name="daily_records")
    losses = models.PositiveIntegerField(default=0)
    weighed_count = models.PositiveIntegerField(default=0)
    weighed_grams = models.PositiveBigIntegerField(default=0)
    notes = models.CharField(max_length=500, blank=True)
    version = models.PositiveIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["flock", "day"], name="unique_flock_day"),
            models.CheckConstraint(condition=models.Q(broken__lte=models.F("eggs")), name="daily_broken_within_eggs"),
            models.CheckConstraint(condition=models.Q(weighed_count=0, weighed_grams=0) | models.Q(weighed_count__gt=0, weighed_grams__gt=0), name="daily_weighing_consistent"),
        ]


class DailyRevision(models.Model):
    record = models.ForeignKey(DailyRecord, on_delete=models.PROTECT, related_name="revisions")
    version = models.PositiveIntegerField()
    snapshot = models.JSONField()
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="aviculture_daily_revisions")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["record", "version"], name="unique_daily_revision")]


class StockItem(models.Model):
    exploitation = models.ForeignKey(Exploitation, on_delete=models.PROTECT, related_name="stock_items")
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=16, choices=[("feed","Aliment"),("vaccine","Vaccin"),("medicine","Médicament"),("other","Autre")])
    balance = models.PositiveBigIntegerField(default=0)
    threshold = models.PositiveBigIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["exploitation","name"], name="unique_stock_item_name")]


class StockMovement(models.Model):
    item = models.ForeignKey(StockItem, on_delete=models.PROTECT, related_name="movements")
    delta = models.BigIntegerField()
    source = models.CharField(max_length=120)
    notes = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["item","source"], name="unique_stock_movement_source"),
                       models.CheckConstraint(condition=~models.Q(delta=0), name="stock_movement_nonzero")]


class HealthTask(models.Model):
    flock = models.ForeignKey(Flock, on_delete=models.PROTECT, related_name="health_tasks")
    title = models.CharField(max_length=120)
    due_date = models.DateField()
    completed_date = models.DateField(null=True, blank=True)
    notes = models.CharField(max_length=500, blank=True)
    item = models.ForeignKey(StockItem, null=True, blank=True, on_delete=models.PROTECT)
    quantity = models.PositiveBigIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["flock","title","due_date"], name="unique_health_task")]


class HatchBatch(models.Model):
    exploitation = models.ForeignKey(Exploitation, on_delete=models.PROTECT, related_name="hatch_batches")
    request_id = models.UUIDField()
    received_date = models.DateField()
    origin = models.CharField(max_length=120, blank=True)
    strain = models.CharField(max_length=100, blank=True)
    received = models.PositiveIntegerField()
    rejected = models.PositiveIntegerField(default=0)
    incubator = models.CharField(max_length=100, blank=True)
    incubated = models.PositiveIntegerField(default=0)
    incubation_date = models.DateField(null=True, blank=True)
    transfer_date = models.DateField(null=True, blank=True)
    expected_date = models.DateField(null=True, blank=True)
    mirage = models.JSONField(null=True, blank=True)
    hatch_date = models.DateField(null=True, blank=True)
    viable = models.PositiveIntegerField(default=0)
    nonviable = models.PositiveIntegerField(default=0)
    unhatched = models.PositiveIntegerField(default=0)
    chick_lot = models.OneToOneField(Flock, null=True, blank=True, on_delete=models.PROTECT, related_name="hatch_batch")

    @property
    def reference(self):
        return f"COU-{self.received_date.year}-{self.pk:05d}"

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["exploitation","request_id"], name="unique_hatch_request"),
            models.CheckConstraint(condition=models.Q(received__gt=0,rejected__lte=models.F("received")), name="hatch_received_valid"),
            models.CheckConstraint(condition=models.Q(incubated__lte=models.F("received")-models.F("rejected")), name="hatch_incubated_valid"),
            models.CheckConstraint(condition=models.Q(hatch_date__isnull=True) | models.Q(incubated=models.F("viable")+models.F("nonviable")+models.F("unhatched")), name="hatch_final_total"),
        ]


class HatchReading(models.Model):
    batch = models.ForeignKey(HatchBatch, on_delete=models.PROTECT, related_name="readings")
    day = models.DateField()
    temperature_tenths = models.IntegerField()
    humidity_tenths = models.PositiveIntegerField()
    turned = models.BooleanField(default=False)
    notes = models.CharField(max_length=500, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["batch","day"], name="unique_hatch_reading_day")]


class Sale(models.Model):
    flock = models.ForeignKey(Flock, on_delete=models.PROTECT, related_name="sales")
    request_id = models.UUIDField(unique=True)
    day = models.DateField()
    product = models.CharField(max_length=10)
    unit = models.CharField(max_length=10)
    quantity = models.PositiveIntegerField()
    pack_size = models.PositiveIntegerField(default=1)
    weight_grams = models.PositiveBigIntegerField(default=0)
    unit_price = models.PositiveBigIntegerField()
    total = models.PositiveBigIntegerField()
    customer = models.CharField(max_length=120, blank=True)
    phone = models.CharField(max_length=32, blank=True)
    initial_paid = models.PositiveBigIntegerField(default=0)
    initial_method = models.CharField(max_length=16, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def reference(self):
        return f"VTE-{self.day.year}-{self.pk:06d}"


class SalePayment(models.Model):
    sale = models.ForeignKey(Sale, on_delete=models.PROTECT, related_name="payments")
    request_id = models.UUIDField(unique=True)
    day = models.DateField()
    amount = models.PositiveBigIntegerField()
    method = models.CharField(max_length=16)


class Expense(models.Model):
    exploitation = models.ForeignKey(Exploitation, on_delete=models.PROTECT, related_name="expenses")
    flock = models.ForeignKey(Flock, null=True, blank=True, on_delete=models.PROTECT, related_name="expenses")
    request_id = models.UUIDField(unique=True)
    day = models.DateField()
    category = models.CharField(max_length=20)
    description = models.CharField(max_length=200)
    amount = models.PositiveBigIntegerField()
    method = models.CharField(max_length=16)
