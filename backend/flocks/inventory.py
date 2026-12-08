from datetime import date
from uuid import UUID
from django.db.models import Sum, F
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET
from accounts.views import failure
from .models import StockItem, StockMovement, HealthTask, Flock, DailyRecord, Sale
from .views import scoped, mutation, integer, string


def item_data(item):
    return {"id":item.pk,"name":item.name,"category":item.category,"balance":item.balance,"threshold":item.threshold}


def apply_movement(item, delta, source, notes=""):
    if not delta:
        return
    if not 0 <= item.balance + delta <= 10**15:
        raise ValueError("Stock insuffisant ou quantité trop élevée.")
    item.balance += delta
    item.save(update_fields=["balance"])
    StockMovement.objects.create(item=item,delta=delta,source=source,notes=notes)


def feed_changes(exploitation, record, item_id, grams):
    deltas = {}
    if record and record.feed_item_id:
        deltas[record.feed_item_id] = record.feed_grams
    if item_id:
        deltas[item_id] = deltas.get(item_id,0)-grams
    items = {i.pk:i for i in StockItem.objects.select_for_update().filter(exploitation=exploitation,category="feed",pk__in=deltas).order_by("pk")}
    if set(items) != set(deltas):
        raise ValueError("Aliment introuvable.")
    for pk,delta in deltas.items():
        if not 0 <= items[pk].balance + delta <= 10**15:
            raise ValueError("Stock d’aliment insuffisant.")
    return [(items[pk],delta) for pk,delta in deltas.items() if delta]


def task_data(task):
    now=timezone.localdate()
    return {"id":task.pk,"lot_id":task.flock_id,"lot_reference":task.flock.reference,"title":task.title,
            "due_date":task.due_date.isoformat(),"completed_date":task.completed_date.isoformat() if task.completed_date else None,
            "status":"done" if task.completed_date else "late" if task.due_date<now else "today" if task.due_date==now else "upcoming",
            "notes":task.notes,"item_id":task.item_id,"quantity":task.quantity}


@never_cache
@require_GET
@scoped
def stock_overview(request, exploitation):
    items=StockItem.objects.filter(exploitation=exploitation).order_by("name")
    movements=StockMovement.objects.filter(item__exploitation=exploitation).select_related("item").order_by("-id")[:50]
    eggs=DailyRecord.objects.filter(flock__house__farm__exploitation=exploitation).aggregate(eggs=Sum("eggs"),broken=Sum("broken"))
    produced=(eggs["eggs"] or 0)-(eggs["broken"] or 0)
    sold=Sale.objects.filter(flock__house__farm__exploitation=exploitation,product="egg").aggregate(n=Sum(F("quantity")*F("pack_size")))["n"] or 0
    return JsonResponse({"items":[item_data(i) for i in items],"eggs_produced":produced,"eggs_available":produced-sold,
                         "movements":[{"id":m.pk,"item":m.item.name,"category":m.item.category,"delta":m.delta,"source":m.source,"notes":m.notes,"created_at":m.created_at.isoformat()} for m in movements]})


@mutation
def create_item(data, exploitation):
    category=string(data,"category",16,True)
    if category not in {"feed","vaccine","medicine","other"}:
        raise ValueError("Catégorie invalide.")
    item=StockItem.objects.create(exploitation=exploitation,name=string(data,"name",100,True),category=category,
                                  threshold=integer(data,"threshold",0,10**12,0))
    return JsonResponse(item_data(item),status=201)


@mutation
def move_stock(data, exploitation):
    item=StockItem.objects.select_for_update().filter(exploitation=exploitation,pk=integer(data,"item_id",1,2**63-1)).first()
    if item is None:
        return failure("Produit introuvable.",404)
    delta=integer(data,"delta",-10**12,10**12)
    if not delta:
        raise ValueError("Quantité non nulle requise.")
    try:
        source="manual:"+str(UUID(string(data,"request_id",36,True)))
    except ValueError:
        raise ValueError("Identifiant d’opération invalide.")
    notes=string(data,"notes",200)
    if not notes:
        raise ValueError("Indiquez le motif du mouvement.")
    previous=item.movements.filter(source=source).first()
    if previous:
        if previous.delta!=delta or previous.notes!=notes:
            return failure("Cette opération existe déjà avec d’autres valeurs.",409)
        return JsonResponse(item_data(item))
    apply_movement(item,delta,source,notes)
    return JsonResponse(item_data(item),status=201)


@never_cache
@require_GET
@scoped
def health_overview(request, exploitation):
    tasks=HealthTask.objects.filter(flock__house__farm__exploitation=exploitation).select_related("flock").order_by("due_date","id")
    return JsonResponse({"tasks":[task_data(t) for t in tasks]})


@mutation
def create_task(data, exploitation):
    lot=Flock.objects.filter(pk=integer(data,"lot_id",1,2**63-1),house__farm__exploitation=exploitation).first()
    if lot is None:
        return failure("Lot introuvable.",404)
    due=date.fromisoformat(string(data,"due_date",10,True))
    if due<lot.arrival_date:
        raise ValueError("Date prévue antérieure à l’arrivée.")
    task=HealthTask.objects.create(flock=lot,title=string(data,"title",120,True),due_date=due,notes=string(data,"notes",500))
    return JsonResponse(task_data(task),status=201)


@mutation
def complete_task(data, exploitation):
    task=HealthTask.objects.select_for_update().filter(pk=integer(data,"task_id",1,2**63-1),flock__house__farm__exploitation=exploitation).first()
    if task is None:
        return failure("Soin introuvable.",404)
    item_id=integer(data,"item_id",0,2**63-1,0)
    qty=integer(data,"quantity",0,10**12,0)
    if bool(item_id)!=bool(qty):
        raise ValueError("Sélectionnez un produit et sa quantité, ou aucun produit.")
    if task.completed_date:
        if (task.item_id or 0)==item_id and task.quantity==qty:
            return JsonResponse(task_data(task))
        return failure("Ce soin est déjà réalisé.",409)
    if item_id:
        item=StockItem.objects.select_for_update().filter(pk=item_id,exploitation=exploitation,category__in=["vaccine","medicine"]).first()
        if item is None:
            return failure("Produit sanitaire introuvable.",404)
        apply_movement(item,-qty,f"health:{task.pk}","Soin du lot "+task.flock.reference)
        task.item=item
    task.quantity=qty
    task.completed_date=timezone.localdate()
    task.save(update_fields=["item","quantity","completed_date"])
    return JsonResponse(task_data(task))
