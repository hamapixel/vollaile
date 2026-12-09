from datetime import date, timedelta
from django.db.models import Sum, F, BigIntegerField, Q
from django.db.models.functions import Coalesce
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET
from accounts.views import failure
from .models import Flock, DailyRecord, Sale, StockItem, HealthTask, HatchBatch
from .views import scoped
from .finance import total, egg_balance


@never_cache
@require_GET
@scoped
def production_report(request,e):
    try:
        start=date.fromisoformat(request.GET.get("start",""))
        end=date.fromisoformat(request.GET.get("end",""))
        lot_id=int(request.GET.get("lot_id","0"))
    except (ValueError,TypeError):
        return failure("Filtres invalides.")
    if start>end or end>timezone.localdate() or (end-start).days>365 or not 0<=lot_id<2**63:
        return failure("Choisissez une période valide de 366 jours maximum.")
    lots=Flock.objects.filter(house__farm__exploitation=e).select_related("house__farm")
    if lot_id:
        lots=lots.filter(pk=lot_id)
        if not lots.exists():
            return failure("Lot introuvable.",404)
    rows=[]
    days={}
    totals={k:0 for k in ("opening","arrivals","closing","losses","sold","eggs","broken","feed_grams","recorded_days")}
    for lot in lots.filter(arrival_date__lte=end).order_by("id"):
        records=lot.daily_records
        birds=lot.sales.filter(product="bird")
        opening=0 if lot.arrival_date>=start else lot.initial_count-total(records.filter(day__lt=start),"losses")-total(birds.filter(day__lt=start),F("quantity")*F("pack_size"))
        arrivals=lot.initial_count if lot.arrival_date>=start else 0
        period=records.filter(day__range=(start,end))
        a=period.aggregate(**{k:Sum(k) for k in ("losses","eggs","broken","feed_grams","weighed_count","weighed_grams")})
        a={k:v or 0 for k,v in a.items()}
        sold=total(birds.filter(day__range=(start,end)),F("quantity")*F("pack_size"))
        closing=opening+arrivals-a["losses"]-sold
        row={"id":lot.pk,"reference":lot.reference,"kind":lot.kind,"farm":lot.house.farm.name,"house":lot.house.name,
             "opening":opening,"arrivals":arrivals,"closing":closing,"sold":sold,"recorded_days":period.count(),
             **{k:a[k] for k in ("losses","eggs","broken","feed_grams")},
             "average_weight_grams":round(a["weighed_grams"]/a["weighed_count"],2) if a["weighed_count"] else None}
        rows.append(row)
        for k in totals:
            totals[k]+=row[k]
        for record in period.values("day","eggs","broken","feed_grams","losses"):
            d=record.pop("day").isoformat()
            bucket=days.setdefault(d,{"eggs":0,"broken":0,"feed_grams":0,"losses":0,"sold":0})
            for k,v in record.items():
                bucket[k]+=v
        for sale in birds.filter(day__range=(start,end)).order_by().values("day").annotate(n=Sum(F("quantity")*F("pack_size"))):
            bucket=days.setdefault(sale["day"].isoformat(),{"eggs":0,"broken":0,"feed_grams":0,"losses":0,"sold":0})
            bucket["sold"]+=sale["n"]
    totals["saleable_eggs"]=totals["eggs"]-totals["broken"]
    return JsonResponse({"start":start.isoformat(),"end":end.isoformat(),"lot_id":lot_id,"totals":totals,"lots":rows,
                         "days":[{"day":d,**v} for d,v in sorted(days.items())]})


@never_cache
@require_GET
@scoped
def notifications(request,e):
    now=timezone.localdate()
    horizon=now+timedelta(days=7)
    items=[]
    def add(key,kind,severity,title,detail,target,day=None):
        items.append({"id":key,"kind":kind,"severity":severity,"title":title,"detail":detail,"target":target,"day":day.isoformat() if day else None})
    for task in HealthTask.objects.filter(flock__house__farm__exploitation=e,completed_date__isnull=True,due_date__lte=horizon).select_related("flock"):
        severity="urgent" if task.due_date<now else "warning" if task.due_date==now else "info"
        add(f"health:{task.pk}","health",severity,task.title,task.flock.reference+" · "+("En retard" if task.due_date<now else "À faire aujourd’hui" if task.due_date==now else "Soin à venir"),"Vaccins",task.due_date)
    for item in StockItem.objects.filter(exploitation=e,balance__lte=F("threshold")):
        quantity=f"{item.balance/1000:g} kg" if item.category=="feed" else f"{item.balance} unités"
        add(f"stock:{item.pk}","stock","urgent" if item.balance==0 else "warning","Rupture de stock" if item.balance==0 else "Stock faible",item.name+" · "+quantity,"Stocks")
    sales=Sale.objects.filter(flock__house__farm__exploitation=e).annotate(extra=Coalesce(Sum("payments__amount"),0,output_field=BigIntegerField())).filter(total__gt=F("initial_paid")+F("extra"))
    for s in sales:
        due=s.total-s.initial_paid-s.extra
        add(f"sale:{s.pk}","credit","info","Créance à encaisser",s.reference+" · "+s.customer+" · "+str(due)+" FCFA","Ventes",s.day)
    if "couvoir" in e.activities:
        for b in HatchBatch.objects.filter(exploitation=e,incubation_date__isnull=False,hatch_date__isnull=True):
            for label,d,key in (("Transfert prévu",b.transfer_date,"transfer"),("Éclosion prévue",b.expected_date,"hatch")):
                if d and d<=horizon:
                    add(f"couvoir:{b.pk}:{key}","hatch","warning" if d<=now else "info",label,b.reference+" · Date prévue","Couvoir",d)
    ranks={"urgent":0,"warning":1,"info":2}
    items.sort(key=lambda x:(ranks[x["severity"]],x["day"] or "9999-12-31",x["id"]))
    return JsonResponse({"items":items,"count":len(items),"urgent":sum(x["severity"]=="urgent" for x in items)})
