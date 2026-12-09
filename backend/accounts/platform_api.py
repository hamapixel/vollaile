from functools import wraps
from datetime import date
from django.contrib.auth import authenticate, login, logout, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.admin.models import LogEntry, ADDITION, CHANGE
from django.core.exceptions import ValidationError
from django.db import transaction, IntegrityError
from django.db.models import Sum
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST
from .models import Exploitation, CommercialPlan, SubscriptionDeposit
from .views import failure, body, limited, phone_number, ACTIVITIES

User=get_user_model()
PLANS={"monthly":"PRO Mensuel","annual":"PRO Annuel"}
METHODS={"orange","moov","wave","cash","bank"}

def guard(fn):
    @wraps(fn)
    def wrapped(request,*args,**kwargs):
        if not request.user.is_authenticated or not request.user.is_active or not request.user.is_superuser:
            return failure("Accès Superadmin requis.",403)
        return fn(request,*args,**kwargs)
    return wrapped

def log(request,obj,message,action=CHANGE):
    LogEntry.objects.log_actions(user_id=request.user.pk,queryset=[obj],action_flag=action,change_message=message)

def plans_data():
    prices=dict(CommercialPlan.objects.values_list("code","price"))
    return [{"code":code,"name":name,"price":prices.get(code)} for code,name in PLANS.items()]

def company(e):
    return {"id":e.pk,"name":e.name,"owner":e.owner.first_name,"phone":e.owner.username,"locality":e.locality,"activities":e.activities,"plan":e.subscription_plan,"status":e.access_status,"until":e.access_until.isoformat(),"suspended":e.suspended}

@never_cache
@require_GET
def public_plans(request):
    return JsonResponse({"plans":plans_data()})

@never_cache
@require_GET
@ensure_csrf_cookie
def session(request):
    u=request.user
    return JsonResponse({"admin":u.username if u.is_authenticated and u.is_active and u.is_superuser else None,"csrfToken":get_token(request)})

@never_cache
@require_POST
@csrf_protect
def sign_in(request):
    d=body(request) or {}
    username=d.get("username","")
    password=d.get("password","")
    if not isinstance(username,str) or not isinstance(password,str) or len(username)>150 or len(password)>128:
        return failure("Identifiants invalides.",401)
    if limited(request,"platform-login",50) or limited(request,"platform-account",10,username.casefold()):
        return failure("Trop de tentatives.",429)
    u=authenticate(request,username=username,password=password)
    if not u or not u.is_active or not u.is_superuser:
        return failure("Identifiants invalides.",401)
    login(request,u)
    return JsonResponse({"admin":u.username,"csrfToken":get_token(request)})

@never_cache
@require_POST
@csrf_protect
@guard
def sign_out(request):
    logout(request)
    return JsonResponse({"admin":None,"csrfToken":get_token(request)})

@never_cache
@require_GET
@guard
def overview(request):
    companies=[company(e) for e in Exploitation.objects.select_related("owner").order_by("-id")]
    deposits=SubscriptionDeposit.objects.select_related("exploitation").order_by("-id")
    return JsonResponse({"companies":companies,"plans":plans_data(),"deposits":[{"id":d.pk,"company":d.exploitation.name,"plan":d.plan,"amount":d.amount,"method":d.method,"reference":d.reference,"until":d.access_until.isoformat(),"day":timezone.localtime(d.created_at).date().isoformat()} for d in deposits[:100]],"received":deposits.aggregate(n=Sum("amount"))["n"] or 0})

@never_cache
@require_POST
@csrf_protect
@guard
def create_company(request):
    d=body(request) or {}
    phone=phone_number(d.get("phone"))
    name=d.get("name","")
    owner=d.get("owner","")
    locality=d.get("locality","")
    password=d.get("password","")
    activities=d.get("activities",[])
    if not phone or not all(isinstance(v,str) for v in (name,owner,locality,password)) or not name.strip() or not owner.strip() or len(name)>150 or len(owner)>150 or len(locality)>100 or len(password)>128 or not isinstance(activities,list) or not activities or not all(isinstance(a,str) and a in ACTIVITIES for a in activities):
        return failure("Vérifiez les informations.")
    candidate=User(username=phone,first_name=owner.strip())
    try:
        validate_password(password,candidate)
        with transaction.atomic():
            u=User.objects.create_user(username=phone,first_name=owner.strip(),password=password)
            e=Exploitation.objects.create(owner=u,name=name.strip(),locality=locality.strip(),activities=sorted(set(activities)))
            log(request,e,"Création administrative de l’exploitation",ADDITION)
    except ValidationError as exc:
        return failure(" ".join(exc.messages))
    except IntegrityError:
        return failure("Ce téléphone est déjà utilisé.",409)
    return JsonResponse(company(e),status=201)

@never_cache
@require_POST
@csrf_protect
@guard
def set_plan(request):
    d=body(request) or {}
    code=d.get("code")
    price=d.get("price")
    if not isinstance(code,str) or code not in PLANS or (price is not None and (type(price) is not int or not 1<=price<=100000000)):
        return failure("Tarif invalide.")
    with transaction.atomic():
        obj,_=CommercialPlan.objects.update_or_create(code=code,defaults={"price":price})
        log(request,obj,"Modification du tarif : "+str(price))
    return JsonResponse({"plans":plans_data()})

@never_cache
@require_POST
@csrf_protect
@guard
def change_access(request,pk):
    d=body(request) or {}
    action=d.get("action")
    try:
        with transaction.atomic():
            e=Exploitation.objects.select_for_update().select_related("owner").filter(pk=pk).first()
            if not e:
                return failure("Exploitation introuvable.",404)
            if action in ("suspend","resume"):
                e.suspended=action=="suspend"
            elif action in ("grant","deposit"):
                plan=d.get("plan")
                if not isinstance(plan,str) or plan not in PLANS:
                    return failure("Formule invalide.")
                try:
                    until=date.fromisoformat(d.get("until",""))
                except (ValueError,TypeError):
                    return failure("Date invalide.")
                if until<timezone.localdate() or until<e.access_until:
                    return failure("La date ne peut pas raccourcir un accès existant.")
                if action=="deposit":
                    amount=d.get("amount")
                    method=d.get("method")
                    ref=d.get("reference")
                    if type(amount) is not int or not 1<=amount<=100000000 or not isinstance(method,str) or method not in METHODS or not isinstance(ref,str) or not ref.strip() or len(ref.strip())>100 or d.get("confirmed") is not True:
                        return failure("Confirmez le dépôt réellement reçu et renseignez sa référence.")
                    SubscriptionDeposit.objects.create(exploitation=e,operator=request.user,plan=plan,amount=amount,method=method,reference=ref.strip(),access_until=until)
                e.subscription_plan=plan
                e.access_until=until
                e.suspended=False
            else:
                return failure("Action invalide.")
            e.save(update_fields=["subscription_plan","access_until","suspended"])
            log(request,e,"Accès : "+str(action)+" · "+e.subscription_plan+" · "+e.access_until.isoformat())
    except IntegrityError:
        return failure("Cette référence de dépôt est déjà enregistrée.",409)
    return JsonResponse(company(e))

@never_cache
@require_GET
@guard
def company_detail(request,pk):
    e=Exploitation.objects.select_related("owner").filter(pk=pk).first()
    if not e:
        return failure("Exploitation introuvable.",404)
    deposits=SubscriptionDeposit.objects.filter(exploitation=e).order_by("-id")
    totals=deposits.aggregate(total=Sum("amount"))
    return JsonResponse({"company":company(e),"received":totals["total"] or 0,"count":deposits.count(),"deposits":[{"id":d.pk,"company":e.name,"plan":d.plan,"amount":d.amount,"method":d.method,"reference":d.reference,"until":d.access_until.isoformat(),"day":timezone.localtime(d.created_at).date().isoformat()} for d in deposits[:100]]})
