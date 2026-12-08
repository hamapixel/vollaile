from datetime import date
from functools import wraps
from django.db import IntegrityError, transaction
from django.db.models import Sum, F
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_POST
from accounts.models import Exploitation
from accounts.views import body, failure
from .models import Farm, House, Flock, DailyRecord, StockItem, HealthTask, Sale


def scoped(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return failure("Connectez-vous pour continuer.", 401)
        exploitation = Exploitation.objects.filter(owner=request.user).first()
        if exploitation is None:
            return failure("Exploitation inaccessible.", 403)
        return view(request, exploitation, *args, **kwargs)
    return wrapped


def string(data, key, max_length, required=False):
    value = data.get(key, "")
    if not isinstance(value, str) or len(value.strip()) > max_length or (required and not value.strip()):
        raise ValueError(f"Vérifiez le champ {key}.")
    return value.strip()


def integer(data, key, lower, upper, default=None):
    value = data.get(key, default)
    if type(value) is not int or not lower <= value <= upper:
        raise ValueError(f"Vérifiez la valeur de {key}.")
    return value


def mutation(view):
    @wraps(view)
    @never_cache
    @require_POST
    @csrf_protect
    @scoped
    def wrapped(request, exploitation):
        data = body(request)
        if data is None:
            return failure("Données invalides.")
        try:
            with transaction.atomic():
                locked = Exploitation.objects.select_for_update().get(pk=exploitation.pk)
                if not locked.can_write:
                    return failure("Accès en lecture seule. Renouvelez votre abonnement.",403)
                return view(data, locked)
        except ValueError as exc:
            return failure(str(exc))
        except IntegrityError:
            return failure("Cet enregistrement existe déjà ou les données sont invalides.", 409)
    return wrapped


def farm_data(farm):
    return {"id": farm.pk, "name": farm.name, "locality": farm.locality}


def house_data(house):
    occupied = house.flocks.aggregate(total=Sum("living_count"))["total"] or 0
    return {"id": house.pk, "farm_id": house.farm_id, "name": house.name, "capacity": house.capacity, "occupied": occupied}


def flock_data(lot):
    return {"id": lot.pk, "reference": lot.reference, "house_id": lot.house_id, "kind": lot.kind, "strain": lot.strain,
            "arrival_date": lot.arrival_date.isoformat(), "arrival_age": lot.arrival_age, "age_days": lot.age_days,
            "initial_count": lot.initial_count, "living_count": lot.living_count, "origin": lot.origin, "purchase_cost": lot.purchase_cost}


@never_cache
@require_GET
@scoped
def overview(request, exploitation):
    farms = Farm.objects.filter(exploitation=exploitation).order_by("id")
    houses = House.objects.filter(farm__exploitation=exploitation).order_by("id")
    lots = Flock.objects.filter(house__farm__exploitation=exploitation).order_by("-id")
    lot_data = [flock_data(lot) for lot in lots]
    daily = DailyRecord.objects.filter(flock__house__farm__exploitation=exploitation, day=timezone.localdate()).aggregate(
        eggs=Sum("eggs"), broken=Sum("broken"), feed_grams=Sum("feed_grams"), losses=Sum("losses"))
    totals = {key: value or 0 for key, value in daily.items()}
    totals["saleable_eggs"] = totals["eggs"] - totals["broken"]
    totals["revenue"] = Sale.objects.filter(flock__house__farm__exploitation=exploitation,day=timezone.localdate()).aggregate(n=Sum("total"))["n"] or 0
    pending = HealthTask.objects.filter(flock__house__farm__exploitation=exploitation, completed_date__isnull=True)
    alerts = {"low_stock": StockItem.objects.filter(exploitation=exploitation, balance__lte=F("threshold")).count(),
              "health_due": pending.filter(due_date__lte=timezone.localdate()).count(),
              "health_upcoming": pending.filter(due_date__gt=timezone.localdate()).count()}
    return JsonResponse({"alerts": alerts, "farms": [farm_data(farm) for farm in farms], "houses": [house_data(house) for house in houses],
                         "lots": lot_data, "living_count": sum(lot["living_count"] for lot in lot_data), "today": totals})


@mutation
def create_farm(data, exploitation):
    farm = Farm.objects.create(exploitation=exploitation, name=string(data,"name",100,True), locality=string(data,"locality",100))
    return JsonResponse(farm_data(farm), status=201)


@mutation
def create_house(data, exploitation):
    farm_id = integer(data,"farm_id",1,2**63-1)
    farm = Farm.objects.filter(pk=farm_id, exploitation=exploitation).first()
    if farm is None:
        return failure("Ferme introuvable.", 404)
    house = House.objects.create(farm=farm, name=string(data,"name",100,True), capacity=integer(data,"capacity",1,1000000))
    return JsonResponse(house_data(house), status=201)


@mutation
def create_flock(data, exploitation):
    house_id = integer(data,"house_id",1,2**63-1)
    house = House.objects.select_for_update().filter(pk=house_id, farm__exploitation=exploitation).first()
    if house is None:
        return failure("Poulailler introuvable.", 404)
    kind = string(data,"kind",16,True)
    allowed = set(exploitation.activities)
    if allowed.intersection({"chair","pondeuses","couvoir"}):
        allowed.add("poussins")
    if kind not in {"chair","pondeuses","poussins"} or kind not in allowed:
        return failure("Ce type de lot ne correspond pas à vos activités.")
    try:
        arrival = date.fromisoformat(string(data,"arrival_date",10,True))
    except ValueError:
        return failure("Date d’arrivée invalide.")
    if arrival > timezone.localdate():
        return failure("La date d’arrivée ne peut pas être future.")
    quantity = integer(data,"initial_count",1,1000000)
    occupied = house.flocks.aggregate(total=Sum("living_count"))["total"] or 0
    if quantity > house.capacity - occupied:
        return failure("Capacité du poulailler insuffisante.", 409)
    lot = Flock.objects.create(house=house,kind=kind,strain=string(data,"strain",100),arrival_date=arrival,
        arrival_age=integer(data,"arrival_age",0,3650,0), initial_count=quantity,living_count=quantity,
        origin=string(data,"origin",120),purchase_cost=integer(data,"purchase_cost",0,10**12,0))
    return JsonResponse(flock_data(lot), status=201)
