from datetime import date
from uuid import UUID
from django.db.models import Sum
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET
from accounts.views import failure
from .models import HatchBatch, HatchReading, House, Flock
from .views import scoped, mutation, integer, string


def dates(value):
    return value.isoformat() if value else None


def batch_data(b):
    return {"id":b.pk,"reference":b.reference,"received_date":dates(b.received_date),"origin":b.origin,"strain":b.strain,
            "received":b.received,"rejected":b.rejected,"incubator":b.incubator,"incubated":b.incubated,
            "incubation_date":dates(b.incubation_date),"transfer_date":dates(b.transfer_date),"expected_date":dates(b.expected_date),
            "mirage":b.mirage,"hatch_date":dates(b.hatch_date),"viable":b.viable,"nonviable":b.nonviable,"unhatched":b.unhatched,
            "chick_reference":b.chick_lot.reference if b.chick_lot_id else None,
            "status":"done" if b.hatch_date else "incubating" if b.incubation_date else "received",
            "hatch_rate":round((b.viable+b.nonviable)/b.incubated*100,2) if b.hatch_date and b.incubated else None,
            "viable_rate":round(b.viable/b.incubated*100,2) if b.hatch_date and b.incubated else None,
            "readings":[{"day":dates(r.day),"temperature_tenths":r.temperature_tenths,"humidity_tenths":r.humidity_tenths,"turned":r.turned,"notes":r.notes} for r in b.readings.all().order_by("-day")]}


def enabled(e):
    return "couvoir" in e.activities


def get_batch(data,e):
    return HatchBatch.objects.select_for_update().filter(exploitation=e,pk=integer(data,"batch_id",1,2**63-1)).first()


def day(data,key):
    return date.fromisoformat(string(data,key,10,True))


@never_cache
@require_GET
@scoped
def hatch_overview(request,e):
    if not enabled(e):
        return failure("Le couvoir n’est pas activé pour cette exploitation.",403)
    batches=HatchBatch.objects.filter(exploitation=e).select_related("chick_lot").order_by("-id")
    return JsonResponse({"batches":[batch_data(b) for b in batches]})


@mutation
def receive(data,e):
    if not enabled(e):
        return failure("Couvoir non activé.",403)
    received=integer(data,"received",1,1000000)
    values={"received":received,"rejected":integer(data,"rejected",0,received,0),
            "received_date":day(data,"received_date"),"origin":string(data,"origin",120),"strain":string(data,"strain",100)}
    if values["received_date"]>timezone.localdate():
        raise ValueError("La réception ne peut pas être future.")
    key=UUID(string(data,"request_id",36,True))
    b=HatchBatch.objects.filter(exploitation=e,request_id=key).first()
    if b:
        if any(getattr(b,k)!=v for k,v in values.items()):
            return failure("Réception déjà enregistrée avec d’autres valeurs.",409)
        return JsonResponse(batch_data(b))
    b=HatchBatch.objects.create(exploitation=e,request_id=key,**values)
    return JsonResponse(batch_data(b),status=201)


@mutation
def incubate(data,e):
    if not enabled(e):
        return failure("Couvoir non activé.",403)
    b=get_batch(data,e)
    if not b:
        return failure("Lot introuvable.",404)
    values={"incubated":integer(data,"incubated",1,b.received-b.rejected),
            "incubator":string(data,"incubator",100,True),"incubation_date":day(data,"incubation_date"),
            "transfer_date":day(data,"transfer_date"),"expected_date":day(data,"expected_date")}
    if not b.received_date<=values["incubation_date"]<=timezone.localdate() or not values["incubation_date"]<=values["transfer_date"]<=values["expected_date"] or values["expected_date"]<=values["incubation_date"]:
        raise ValueError("Vérifiez l’ordre des dates d’incubation, transfert et éclosion.")
    if b.incubation_date:
        if all(getattr(b,k)==v for k,v in values.items()):
            return JsonResponse(batch_data(b))
        return failure("Incubation déjà enregistrée.",409)
    for k,v in values.items():
        setattr(b,k,v)
    b.save(update_fields=list(values))
    return JsonResponse(batch_data(b))


@mutation
def reading(data,e):
    if not enabled(e):
        return failure("Couvoir non activé.",403)
    b=get_batch(data,e)
    if not b:
        return failure("Lot introuvable.",404)
    d=day(data,"day")
    if not b.incubation_date or not b.incubation_date<=d<=timezone.localdate():
        raise ValueError("Date de suivi invalide.")
    turned=data.get("turned",False)
    if type(turned) is not bool:
        raise ValueError("Retournement invalide.")
    values={"temperature_tenths":integer(data,"temperature_tenths",-100,600),
            "humidity_tenths":integer(data,"humidity_tenths",0,1000),"turned":turned,"notes":string(data,"notes",500)}
    prior=b.readings.filter(day=d).first()
    if prior and all(getattr(prior,k)==v for k,v in values.items()):
        return JsonResponse(batch_data(b))
    if b.hatch_date or prior:
        return failure("Suivi déjà enregistré ou incubation clôturée.",409)
    HatchReading.objects.create(batch=b,day=d,**values)
    return JsonResponse(batch_data(b))


@mutation
def candle(data,e):
    if not enabled(e):
        return failure("Couvoir non activé.",403)
    b=get_batch(data,e)
    if not b:
        return failure("Lot introuvable.",404)
    d=day(data,"day")
    if not b.incubation_date or not b.incubation_date<=d<=timezone.localdate():
        raise ValueError("Date de mirage invalide.")
    values={k:integer(data,k,0,b.incubated,0) for k in ("viable","clear","dead","contaminated")}
    if sum(values.values())!=b.incubated:
        raise ValueError("Le total du mirage doit correspondre aux œufs incubés.")
    values["day"]=dates(d)
    if b.mirage==values:
        return JsonResponse(batch_data(b))
    if b.hatch_date or b.mirage:
        return failure("Mirage déjà enregistré ou incubation clôturée.",409)
    b.mirage=values
    b.save(update_fields=["mirage"])
    return JsonResponse(batch_data(b))


@mutation
def finish(data,e):
    if not enabled(e):
        return failure("Couvoir non activé.",403)
    b=get_batch(data,e)
    if not b:
        return failure("Lot introuvable.",404)
    d=day(data,"hatch_date")
    values={k:integer(data,k,0,b.incubated,0) for k in ("viable","nonviable","unhatched")}
    house_id=integer(data,"house_id",0,2**63-1,0)
    kind=string(data,"kind",16) or "poussins"
    if not b.incubation_date or not b.incubation_date<=d<=timezone.localdate() or sum(values.values())!=b.incubated:
        raise ValueError("Date ou total d’éclosion incohérent.")
    if b.mirage and (d<date.fromisoformat(b.mirage["day"]) or values["viable"]+values["nonviable"]>b.mirage["viable"]):
        raise ValueError("Résultat incompatible avec le mirage.")
    if b.readings.filter(day__gt=d).exists():
        raise ValueError("Une mesure a été enregistrée après cette date.")
    if b.hatch_date:
        same_lot=(b.chick_lot.house_id==house_id and b.chick_lot.kind==kind) if b.chick_lot_id else not house_id
        if b.hatch_date==d and same_lot and all(getattr(b,k)==v for k,v in values.items()):
            return JsonResponse(batch_data(b))
        return failure("Éclosion déjà clôturée.",409)
    if values["viable"]:
        if kind not in {"chair","pondeuses","poussins"} or (kind!="poussins" and kind not in e.activities):
            raise ValueError("Type de lot non activé.")
        house=House.objects.select_for_update().filter(pk=house_id,farm__exploitation=e).first()
        if not house:
            return failure("Choisissez un poulailler de votre exploitation.",404)
        occupied=house.flocks.aggregate(n=Sum("living_count"))["n"] or 0
        if occupied+values["viable"]>house.capacity:
            return failure("Capacité du poulailler insuffisante.",409)
        b.chick_lot=Flock.objects.create(house=house,kind=kind,strain=b.strain,arrival_date=d,arrival_age=0,
                                        initial_count=values["viable"],living_count=values["viable"],origin=b.reference)
    elif house_id:
        raise ValueError("Aucun poulailler nécessaire sans poussin viable.")
    for k,v in values.items():
        setattr(b,k,v)
    b.hatch_date=d
    b.save(update_fields=[*values,"hatch_date","chick_lot"])
    return JsonResponse(batch_data(b))
