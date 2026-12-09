from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_POST
from .models import Exploitation, FarmWorker
from .views import body, failure, phone_number
from flocks.models import Farm, House

User=get_user_model()

def worker_data(w):
    return {"id":w.pk,"name":w.user.first_name,"phone":w.user.username,"active":w.active and w.user.is_active,
            "scope":f"house:{w.house_id}" if w.house_id else f"farm:{w.farm_id}" if w.farm_id else "all",
            "scope_label":f"{w.house.farm.name} · {w.house.name}" if w.house_id else w.farm.name if w.farm_id else "Toute l’exploitation"}

def assignment(e, scope):
    if scope == "all":
        return None, None
    if not isinstance(scope,str):
        raise ValueError("Affectation invalide.")
    kind,sep,raw=scope.partition(":")
    if not sep or not raw.isascii() or not raw.isdigit() or len(raw)>18:
        raise ValueError("Affectation invalide.")
    if kind=="farm":
        farm=Farm.objects.filter(exploitation=e,pk=int(raw)).first()
        if farm:
            return farm,None
    if kind=="house":
        house=House.objects.filter(farm__exploitation=e,pk=int(raw)).first()
        if house:
            return None,house
    raise ValueError("Cette affectation est inaccessible.")

@never_cache
@require_GET
def workers(request):
    e=Exploitation.objects.filter(owner=request.user).first() if request.user.is_authenticated else None
    if e is None:
        return failure("Accès réservé au propriétaire.",403)
    return JsonResponse({"workers":[worker_data(w) for w in e.workers.select_related("user","farm","house__farm").order_by("id")]})

@never_cache
@require_POST
@csrf_protect
def create_worker(request):
    data=body(request)
    if data is None:
        return failure("Données invalides.")
    name,phone,password=data.get("name"),phone_number(data.get("phone")),data.get("password")
    if not isinstance(name,str) or not name.strip() or len(name.strip())>150 or not phone or not isinstance(password,str) or len(password)>128:
        return failure("Vérifiez le nom, le téléphone et le mot de passe.")
    if not request.user.is_authenticated:
        return failure("Accès réservé au propriétaire.",403)
    try:
        with transaction.atomic():
            e=Exploitation.objects.select_for_update().filter(owner=request.user).first()
            if e is None or not e.can_write:
                return failure("Accès réservé au propriétaire avec abonnement valide.",403)
            farm,house=assignment(e,data.get("scope","all"))
            validate_password(password,User(username=phone,first_name=name.strip()))
            user=User.objects.create_user(username=phone,first_name=name.strip(),password=password)
            worker=FarmWorker.objects.create(user=user,exploitation=e,farm=farm,house=house)
            return JsonResponse(worker_data(worker),status=201)
    except ValueError as exc:
        return failure(str(exc))
    except ValidationError as exc:
        return failure(" ".join(exc.messages))
    except IntegrityError:
        return failure("Ce numéro est déjà utilisé.",409)

@never_cache
@require_POST
@csrf_protect
def change_worker(request):
    data=body(request)
    if data is None or type(data.get("id")) is not int or data.get("action") not in {"disable","reset","assign"}:
        return failure("Données invalides.")
    if not request.user.is_authenticated:
        return failure("Accès réservé au propriétaire.",403)
    try:
        with transaction.atomic():
            e=Exploitation.objects.select_for_update().filter(owner=request.user).first()
            if e is None:
                return failure("Accès réservé au propriétaire.",403)
            w=e.workers.select_for_update().select_related("user").filter(pk=data["id"]).first()
            if w is None:
                return failure("Fermier introuvable.",404)
            if data["action"]=="assign":
                if not e.can_write:
                    return failure("Renouvelez votre abonnement.",403)
                w.farm,w.house=assignment(e,data.get("scope"))
                w.save(update_fields=["farm","house"])
            elif data["action"]=="disable":
                w.active=False
                w.user.is_active=False
                w.user.set_unusable_password()
                w.user.save(update_fields=["is_active","password"])
                w.save(update_fields=["active"])
            else:
                if not e.can_write:
                    return failure("Renouvelez votre abonnement.",403)
                password=data.get("password")
                if not isinstance(password,str) or len(password)>128:
                    return failure("Mot de passe invalide.")
                validate_password(password,w.user)
                w.user.set_password(password)
                w.user.is_active=True
                w.user.save(update_fields=["password","is_active"])
                w.active=True
                w.save(update_fields=["active"])
            return JsonResponse(worker_data(w))
    except ValueError as exc:
        return failure(str(exc))
    except ValidationError as exc:
        return failure(" ".join(exc.messages))
