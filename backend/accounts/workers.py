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

User=get_user_model()

def worker_data(w):
    return {"id":w.pk,"name":w.user.first_name,"phone":w.user.username,"active":w.active and w.user.is_active}

@never_cache
@require_GET
def workers(request):
    e=Exploitation.objects.filter(owner=request.user).first() if request.user.is_authenticated else None
    if e is None:
        return failure("Accès réservé au propriétaire.",403)
    return JsonResponse({"workers":[worker_data(w) for w in e.workers.select_related("user").order_by("id")]})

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
            validate_password(password,User(username=phone,first_name=name.strip()))
            user=User.objects.create_user(username=phone,first_name=name.strip(),password=password)
            worker=FarmWorker.objects.create(user=user,exploitation=e)
            return JsonResponse(worker_data(worker),status=201)
    except ValidationError as exc:
        return failure(" ".join(exc.messages))
    except IntegrityError:
        return failure("Ce numéro est déjà utilisé.",409)

@never_cache
@require_POST
@csrf_protect
def change_worker(request):
    data=body(request)
    if data is None or type(data.get("id")) is not int or data.get("action") not in {"disable","reset"}:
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
            if data["action"]=="disable":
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
    except ValidationError as exc:
        return failure(" ".join(exc.messages))
