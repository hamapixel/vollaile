from datetime import date
from uuid import UUID
from django.db.models import Sum, F, Q, BigIntegerField
from django.db.models.functions import Coalesce
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET
from accounts.views import failure
from .models import Sale, SalePayment, Expense, Flock, DailyRecord
from .views import scoped, mutation, integer, string

METHODS={"cash","orange","moov","wave","bank"}
CATEGORIES={"feed","health","transport","salary","equipment","birds","other"}


def total(q, field):
    return q.aggregate(n=Sum(field))["n"] or 0


def sales_for(e):
    return Sale.objects.filter(flock__house__farm__exploitation=e)


def sold_birds(lot, **filters):
    return total(lot.sales.filter(product="bird", **filters), F("quantity") * F("pack_size"))


def egg_balance(lot):
    produced=lot.daily_records.aggregate(n=Sum(F("eggs")-F("broken")))["n"] or 0
    sold=lot.sales.filter(product="egg").aggregate(n=Sum(F("quantity")*F("pack_size")))["n"] or 0
    return produced-sold


def check_daily_ledger(lot, day, values):
    # The accounting convention within a date is production/losses, then sales.
    records={r.day:{"eggs":r.eggs,"broken":r.broken,"losses":r.losses,"weighed_count":r.weighed_count,"feed_grams":r.feed_grams} for r in lot.daily_records.exclude(day=day)}
    records[day]=values
    sales={}
    for sale in lot.sales.all():
        counts=sales.setdefault(sale.day,[0,0])
        counts[0 if sale.product=="bird" else 1]+=sale.quantity*sale.pack_size
    birds=lot.initial_count
    eggs=0
    for d in sorted(set(records)|set(sales)):
        r=records.get(d)
        if r:
            if r["losses"]>birds or r["weighed_count"]>birds or (birds==0 and (r["eggs"] or r["feed_grams"])):
                raise ValueError("Cette saisie rend l’effectif ou une journée enregistrée incohérent.")
            birds-=r["losses"]
            eggs+=r["eggs"]-r["broken"]
        b,eg=sales.get(d,(0,0))
        birds-=b
        eggs-=eg
        if birds<0 or eggs<0:
            raise ValueError("Cette correction est incompatible avec une vente enregistrée.")
    return birds


def method(data,key="method",optional=False):
    value=string(data,key,16,not optional)
    if value not in METHODS and not (optional and not value):
        raise ValueError("Mode de paiement invalide.")
    return value


def sale_data(s):
    payments=[{"id":p.pk,"day":p.day.isoformat(),"amount":p.amount,"method":p.method} for p in s.payments.all().order_by("id")]
    paid=s.initial_paid+sum(p["amount"] for p in payments)
    return {"id":s.pk,"reference":s.reference,"lot_id":s.flock_id,"lot_reference":s.flock.reference,"strain":s.flock.strain,
            "day":s.day.isoformat(),"product":s.product,"unit":s.unit,"quantity":s.quantity,
            "pack_size":s.pack_size,"weight_grams":s.weight_grams,"unit_price":s.unit_price,"total":s.total,
            "customer":s.customer,"phone":s.phone,"initial_paid":s.initial_paid,"initial_method":s.initial_method,
            "paid":paid,"due":s.total-paid,"payments":payments}


def expense_data(e):
    return {"id":e.pk,"day":e.day.isoformat(),"category":e.category,"description":e.description,
            "amount":e.amount,"method":e.method,"lot_id":e.flock_id}


@never_cache
@require_GET
@scoped
def finance_overview(request,e):
    sales=sales_for(e).select_related("flock").prefetch_related("payments").order_by("-id")
    expenses=Expense.objects.filter(exploitation=e).order_by("-id")
    today=timezone.localdate()
    period=sales.filter(day=today)
    received=total(period,"initial_paid")+total(SalePayment.objects.filter(sale__flock__house__farm__exploitation=e,day=today),"amount")
    all_received=total(sales,"initial_paid")+total(SalePayment.objects.filter(sale__flock__house__farm__exploitation=e),"amount")
    lots=Flock.objects.filter(house__farm__exploitation=e).order_by("-id")
    recent_ids=list(sales.values_list("pk",flat=True)[:100])
    outstanding=sales.annotate(extra_paid=Coalesce(Sum("payments__amount"),0,output_field=BigIntegerField())).filter(total__gt=F("initial_paid")+F("extra_paid"))
    shown=sales.filter(Q(pk__in=recent_ids)|Q(pk__in=outstanding.values("pk")))
    return JsonResponse({"sales":[sale_data(s) for s in shown],"expenses":[expense_data(x) for x in expenses[:100]],
        "lots":[{"id":l.pk,"reference":l.reference,"name":l.name,"kind":l.kind,"strain":l.strain,"initial_count":l.initial_count,"purchase_cost":l.purchase_cost,"sold_count":sold_birds(l),"losses":total(l.daily_records,"losses"),"living_count":l.living_count,"eggs_available":egg_balance(l),"revenue":total(l.sales,"total"),"recorded_expenses":total(l.expenses,"amount")} for l in lots],
        "today":{"revenue":total(period,"total"),"received":received,"expenses":total(expenses.filter(day=today),"amount")},
        "totals":{"revenue":total(sales,"total"),"received":all_received,"expenses":total(expenses,"amount"),"due":total(sales,"total")-all_received}})


@mutation
def create_sale(data,e):
    lot=Flock.objects.select_for_update().filter(pk=integer(data,"lot_id",1,2**63-1),house__farm__exploitation=e).first()
    if not lot:
        return failure("Lot introuvable.",404)
    key=UUID(string(data,"request_id",36,True))
    product=string(data,"product",10,True)
    unit=string(data,"unit",10,True)
    qty=integer(data,"quantity",1,1000000)
    price=integer(data,"unit_price",1,100000000)
    pack=integer(data,"pack_size",1,10000,1)
    weight=integer(data,"weight_grams",0,10**9,0)
    if product=="egg":
        if lot.kind!="pondeuses" or unit not in {"unit","plateau","carton"} or weight or (unit=="unit" and pack!=1):
            raise ValueError("Conditionnement des œufs invalide.")
        amount=qty*pack
        value=qty*price
    elif product=="bird":
        if unit not in {"unit","kg","carton"} or (unit!="carton" and pack!=1) or (unit=="kg" and not weight) or (unit!="kg" and weight) or (unit=="carton" and (lot.kind!="poussins" or not lot.strain.strip())):
            raise ValueError("Unité de vente des volailles invalide.")
        amount=qty*pack
        value=(weight*price+500)//1000 if unit=="kg" else qty*price
    else:
        raise ValueError("Produit invalide.")
    if not 0<value<=10**14:
        raise ValueError("Montant invalide.")
    paid=integer(data,"initial_paid",0,value,0)
    customer=string(data,"customer",120)
    phone=string(data,"phone",32)
    paymethod=method(data,"initial_method",optional=not paid) if paid else ""
    if paid<value and not customer:
        raise ValueError("Indiquez le nom du client pour une vente à crédit.")
    values={"flock":lot,"product":product,"unit":unit,"quantity":qty,"pack_size":pack,"weight_grams":weight,"unit_price":price,"total":value,
            "customer":customer,"phone":phone,"initial_paid":paid,"initial_method":paymethod}
    previous=sales_for(e).filter(request_id=key).first()
    if previous:
        if any(getattr(previous,k)!=v for k,v in values.items()):
            return failure("Opération déjà enregistrée avec d’autres valeurs.",409)
        return JsonResponse(sale_data(previous))
    if amount>(egg_balance(lot) if product=="egg" else lot.living_count):
        return failure("Quantité disponible insuffisante.",409)
    sale=Sale.objects.create(request_id=key,day=timezone.localdate(),**values)
    if product=="bird":
        lot.living_count-=amount
        lot.save(update_fields=["living_count"])
    return JsonResponse(sale_data(sale),status=201)


@mutation
def pay_sale(data,e):
    s=sales_for(e).select_for_update().filter(pk=integer(data,"sale_id",1,2**63-1)).first()
    if not s:
        return failure("Vente introuvable.",404)
    key=UUID(string(data,"request_id",36,True))
    amount=integer(data,"amount",1,10**14)
    m=method(data)
    prior=s.payments.filter(request_id=key).first()
    if prior:
        if prior.amount!=amount or prior.method!=m:
            return failure("Paiement déjà enregistré avec d’autres valeurs.",409)
        return JsonResponse(sale_data(s))
    if amount>s.total-s.initial_paid-total(s.payments,"amount"):
        return failure("Le versement dépasse le reste à payer.",409)
    SalePayment.objects.create(sale=s,request_id=key,day=timezone.localdate(),amount=amount,method=m)
    return JsonResponse(sale_data(s),status=201)


@mutation
def create_expense(data,e):
    key=UUID(string(data,"request_id",36,True))
    lot_id=integer(data,"lot_id",0,2**63-1,0)
    lot=Flock.objects.filter(pk=lot_id,house__farm__exploitation=e).first() if lot_id else None
    if lot_id and not lot:
        return failure("Lot introuvable.",404)
    cat=string(data,"category",20,True)
    if cat not in CATEGORIES:
        raise ValueError("Catégorie invalide.")
    values={"flock":lot,"category":cat,"description":string(data,"description",200,True),"amount":integer(data,"amount",1,10**14),"method":method(data)}
    prior=Expense.objects.filter(exploitation=e,request_id=key).first()
    if prior:
        if any(getattr(prior,k)!=v for k,v in values.items()):
            return failure("Dépense déjà enregistrée avec d’autres valeurs.",409)
        return JsonResponse(expense_data(prior))
    x=Expense.objects.create(exploitation=e,request_id=key,day=timezone.localdate(),**values)
    return JsonResponse(expense_data(x),status=201)

@never_cache
@require_GET
@scoped
def finance_report(request,e):
    try:
        start=date.fromisoformat(request.GET.get("start",""))
        end=date.fromisoformat(request.GET.get("end",""))
    except ValueError:
        return failure("Période invalide.")
    if start>end or end>timezone.localdate() or (end-start).days>365:
        return failure("Choisissez une période valide de 366 jours maximum, jusqu’à aujourd’hui.")
    sales=sales_for(e).filter(day__range=(start,end))
    payments=SalePayment.objects.filter(sale__flock__house__farm__exploitation=e,day__range=(start,end))
    expenses=Expense.objects.filter(exploitation=e,day__range=(start,end))
    revenue=total(sales,"total")
    received=total(sales,"initial_paid")+total(payments,"amount")
    spent=total(expenses,"amount")
    days={}
    def add(query,field,key):
        for row in query.order_by().values("day").annotate(amount=Sum(field)):
            values=days.setdefault(row["day"].isoformat(),{"revenue":0,"received":0,"expenses":0})
            values[key]+=row["amount"] or 0
    add(sales,"total","revenue")
    add(sales,"initial_paid","received")
    add(payments,"amount","received")
    add(expenses,"amount","expenses")
    lot_sales={x["flock_id"]:x["amount"] for x in sales.order_by().values("flock_id").annotate(amount=Sum("total"))}
    lot_expenses={x["flock_id"]:x["amount"] for x in expenses.order_by().values("flock_id").annotate(amount=Sum("amount"))}
    lots=Flock.objects.filter(house__farm__exploitation=e,pk__in=set(lot_sales)|{k for k in lot_expenses if k is not None}).order_by("id")
    return JsonResponse({"start":start.isoformat(),"end":end.isoformat(),"revenue":revenue,"received":received,"expenses":spent,
        "net":received-spent,"general_expenses":lot_expenses.get(None,0),
        "days":[{"day":d,**values} for d,values in sorted(days.items())],
        "lots":[{"id":l.pk,"reference":l.reference,"revenue":lot_sales.get(l.pk,0),"expenses":lot_expenses.get(l.pk,0)} for l in lots],
        "expense_categories":list(expenses.order_by().values("category").annotate(amount=Sum("amount")).order_by("category"))})
