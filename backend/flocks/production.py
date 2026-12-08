from datetime import date
from django.db.models import Sum
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET
from accounts.views import failure
from .models import Flock, House, DailyRecord, DailyRevision
from .views import scoped, mutation, integer, string
from .inventory import feed_changes, apply_movement

FIELDS = ("eggs", "broken", "feed_grams", "losses", "weighed_count", "weighed_grams", "notes", "feed_item_id")


def total_losses(query):
    return query.aggregate(total=Sum("losses"))["total"] or 0


def date_for(lot, value):
    try:
        day = date.fromisoformat(value)
    except (ValueError, TypeError):
        raise ValueError("Date invalide.")
    if not lot.arrival_date <= day <= timezone.localdate():
        raise ValueError("Choisissez une date entre l’arrivée du lot et aujourd’hui.")
    return day


def record_data(record):
    return {**{field: getattr(record, field) for field in FIELDS}, "version": record.version,
            "day": record.day.isoformat(), "saleable_eggs": record.eggs - record.broken,
            "average_weight_grams": round(record.weighed_grams / record.weighed_count, 2) if record.weighed_count else None}


def day_data(lot, day):
    record = lot.daily_records.filter(day=day).first()
    start = lot.initial_count - total_losses(lot.daily_records.filter(day__lt=day))
    data = record_data(record) if record else {
        "day": day.isoformat(), "version": 0, "eggs": 0, "broken": 0, "feed_grams": 0, "losses": 0,
        "weighed_count": 0, "weighed_grams": 0, "notes": "", "feed_item_id": None, "saleable_eggs": 0, "average_weight_grams": None}
    data["start_count"] = start
    data["end_count"] = start - data["losses"]
    data["laying_rate"] = round(data["eggs"] / start * 100, 2) if start and lot.kind == "pondeuses" else None
    return data


@never_cache
@require_GET
@scoped
def daily(request, exploitation):
    try:
        lot_id = int(request.GET.get("lot_id", "0"))
        if not 0 < lot_id < 2**63:
            raise ValueError()
    except (ValueError, TypeError):
        return failure("Lot invalide.")
    lot = Flock.objects.filter(pk=lot_id, house__farm__exploitation=exploitation).first()
    if lot is None:
        return failure("Lot introuvable.", 404)
    try:
        day = date_for(lot, request.GET.get("day", ""))
    except ValueError as exc:
        return failure(str(exc))
    history = [record_data(r) for r in lot.daily_records.order_by("-day")[:14]]
    return JsonResponse({"record": day_data(lot, day), "history": history})


@mutation
def save_daily(data, exploitation):
    lot_id = integer(data, "lot_id", 1, 2**63-1)
    lot = Flock.objects.select_for_update().filter(pk=lot_id, house__farm__exploitation=exploitation).first()
    if lot is None:
        return failure("Lot introuvable.", 404)
    day = date_for(lot, string(data, "day", 10, True))
    version = integer(data, "version", 0, 2**31-2)
    values = {
        "eggs": integer(data, "eggs", 0, 10000000, 0),
        "broken": integer(data, "broken", 0, 10000000, 0),
        "feed_grams": integer(data, "feed_grams", 0, 10**12, 0),
        "losses": integer(data, "losses", 0, 1000000, 0),
        "weighed_count": integer(data, "weighed_count", 0, 1000000, 0),
        "weighed_grams": integer(data, "weighed_grams", 0, 10**12, 0),
        "notes": string(data, "notes", 500),
    }
    if values["broken"] > values["eggs"]:
        return failure("Les œufs cassés ne peuvent pas dépasser les œufs récoltés.")
    if lot.kind != "pondeuses" and (values["eggs"] or values["broken"]):
        return failure("La collecte d’œufs est réservée aux pondeuses.")
    if bool(values["weighed_count"]) != bool(values["weighed_grams"]):
        return failure("Renseignez le nombre pesé et le poids total, ou laissez les deux à zéro.")
    record = lot.daily_records.filter(day=day).first()
    item_id = integer(data, "feed_item_id", 0, 2**63-1, (record.feed_item_id or 0) if record else 0)
    values["feed_item_id"] = item_id or None
    if item_id and not values["feed_grams"]:
        values["feed_item_id"] = None
    if record and all(getattr(record, key) == value for key, value in values.items()):
        return JsonResponse(day_data(lot, day))
    if version != (record.version if record else 0):
        return failure("Cette journée a été modifiée. Rechargez-la avant de continuer.", 409)
    before = lot.initial_count - total_losses(lot.daily_records.filter(day__lt=day))
    other_losses = total_losses(lot.daily_records.exclude(day=day))
    new_living = lot.initial_count - other_losses - values["losses"]
    if new_living < 0 or values["losses"] > before:
        return failure("Les pertes dépassent l’effectif disponible.")
    if values["weighed_count"] > before:
        return failure("Le nombre pesé dépasse l’effectif disponible.")
    if before == 0 and (values["eggs"] or values["feed_grams"] or values["weighed_count"]):
        return failure("Ce lot n’a plus de volailles à cette date.")
    # A historical correction must not invalidate a later recorded weighing or production.
    remaining = before - values["losses"]
    for later in lot.daily_records.filter(day__gt=day).order_by("day"):
        if later.weighed_count > remaining or later.losses > remaining or (remaining == 0 and (later.eggs or later.feed_grams)):
            return failure("Cette correction rend une journée ultérieure incohérente. Corrigez d’abord cette journée.", 409)
        remaining -= later.losses
    house = House.objects.select_for_update().get(pk=lot.house_id)
    other_occupied = house.flocks.exclude(pk=lot.pk).aggregate(total=Sum("living_count"))["total"] or 0
    if other_occupied + new_living > house.capacity:
        return failure("Cette correction dépasserait la capacité du poulailler.", 409)
    changes = feed_changes(exploitation, record, values["feed_item_id"], values["feed_grams"])
    created = record is None
    if created:
        record = DailyRecord.objects.create(flock=lot, day=day, **values)
    else:
        for field, value in values.items():
            setattr(record, field, value)
        record.version += 1
        record.save()
    DailyRevision.objects.create(record=record, version=record.version, snapshot=values)
    for item, delta in changes:
        apply_movement(item, delta, f"daily:{record.pk}:{record.version}", "Alimentation du lot " + lot.reference)
    lot.living_count = new_living
    lot.save(update_fields=["living_count"])
    return JsonResponse(day_data(lot, day), status=201 if created else 200)
