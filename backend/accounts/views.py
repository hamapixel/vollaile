import hashlib
import json
import re

from django.contrib.auth import authenticate, get_user_model, login, logout, update_session_auth_hash
from .passwords import validate_client_password
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .models import Exploitation, FarmWorker, trial_end

User = get_user_model()
ACTIVITIES = {"chair", "pondeuses", "couvoir", "poussins"}


def failure(message, status=400):
    return JsonResponse({"detail": message}, status=status)


def csrf_failure(request, reason=""):
    return failure("Session de sécurité expirée. Rechargez la page.", 403)


def phone_number(value):
    if not isinstance(value, str):
        return None
    value = re.sub(r"[\s-]", "", value)
    if value.startswith("00223"):
        value = "+" + value[2:]
    if re.fullmatch(r"[0-9]{8}", value):
        value = "+223" + value
    return value if re.fullmatch(r"\+223[0-9]{8}", value) else None


def body(request):
    if request.content_type != "application/json" or len(request.body) > 8192:
        return None
    try:
        data = json.loads(request.body)
        return data if isinstance(data, dict) else None
    except (ValueError, UnicodeError):
        return None


def limited(request, action, maximum, identity=""):
    # Local development cache. Use a shared cache and trusted proxy policy in production.
    raw = f"{action}:{request.META.get('REMOTE_ADDR', '')}:{identity}"
    key = "auth:" + hashlib.sha256(raw.encode()).hexdigest()
    if cache.add(key, 1, 300):
        return False
    try:
        return cache.incr(key) > maximum
    except ValueError:
        cache.add(key, 1, 300)
        return False


def owner_data(request):
    if not request.user.is_authenticated:
        return None
    farm = Exploitation.objects.filter(owner=request.user).first()
    role = "owner"
    if farm is None:
        worker = FarmWorker.objects.select_related("exploitation").filter(user=request.user,active=True,user__is_active=True).first()
        if worker is None:
            return None
        farm = worker.exploitation
        role = "worker"
    return {
        "role": role,
        "name": request.user.first_name,
        "phone": request.user.username,
        "exploitation": {"id": farm.pk, "name": farm.name, "locality": farm.locality, "activities": farm.activities, "document_settings": farm.document_settings, "subscription": {"plan":farm.subscription_plan,"status":farm.access_status,"until":farm.access_until.isoformat(),"can_write":farm.can_write}},
    }


def session_data(request):
    return {"user": owner_data(request), "csrfToken": get_token(request)}


@never_cache
@ensure_csrf_cookie
@require_GET
def session(request):
    return JsonResponse(session_data(request))


@never_cache
@require_POST
@csrf_protect
def register(request):
    if request.user.is_authenticated:
        return failure("Déconnectez-vous avant de créer un autre compte.", 409)
    if limited(request, "register", 15):
        return failure("Trop de tentatives. Réessayez dans quelques minutes.", 429)
    data = body(request)
    if data is None:
        return failure("Données invalides.")
    name = data.get("name", "")
    farm_name = data.get("farm", "")
    locality = data.get("locality", "")
    phone = phone_number(data.get("phone"))
    password = data.get("password")
    activities = data.get("activities")
    if not all(isinstance(v, str) for v in (name, farm_name, locality, password)):
        return failure("Informations invalides.")
    if not phone or not name.strip() or len(name.strip()) > 150 or not farm_name.strip() or len(farm_name.strip()) > 150 or len(locality.strip()) > 100:
        return failure("Vérifiez votre nom, téléphone et exploitation.")
    if not isinstance(activities, list) or not activities or not all(isinstance(a, str) and a in ACTIVITIES for a in activities):
        return failure("Sélectionnez au moins une activité.")
    if len(password) > 128:
        return failure("Mot de passe trop long.")
    candidate = User(username=phone, first_name=name.strip())
    try:
        validate_client_password(password, candidate)
    except ValidationError as exc:
        return failure(" ".join(exc.messages))
    try:
        with transaction.atomic():
            user = User.objects.create_user(username=phone, first_name=name.strip(), password=password)
            Exploitation.objects.create(owner=user, name=farm_name.strip(), locality=locality.strip(), activities=sorted(set(activities)), subscription_plan="trial", access_until=trial_end(), suspended=False)
    except IntegrityError:
        return failure("Impossible de créer ce compte. Vérifiez vos informations ou connectez-vous.", 409)
    login(request, user)
    return JsonResponse(session_data(request), status=201)


@never_cache
@require_POST
@csrf_protect
def sign_in(request):
    data = body(request)
    if data is None:
        return failure("Données invalides.")
    phone = phone_number(data.get("phone"))
    password = data.get("password")
    if limited(request, "login-ip", 50) or limited(request, "login-phone", 10, phone or "invalid"):
        return failure("Trop de tentatives. Réessayez dans quelques minutes.", 429)
    if not phone or not isinstance(password, str) or len(password) > 128:
        return failure("Téléphone ou mot de passe incorrect.", 401)
    user = authenticate(request, username=phone, password=password)
    if user is None or not (Exploitation.objects.filter(owner=user).exists() or FarmWorker.objects.filter(user=user,active=True).exists()):
        return failure("Téléphone ou mot de passe incorrect.", 401)
    login(request, user)
    return JsonResponse(session_data(request))


@never_cache
@require_POST
@csrf_protect
def sign_out(request):
    logout(request)
    return JsonResponse(session_data(request))


@never_cache
@require_GET
def profile(request):
    user = owner_data(request)
    if user is None:
        return failure("Connectez-vous pour continuer.", 401)
    return JsonResponse(user)


@never_cache
@require_POST
@csrf_protect
def change_password(request):
    if not request.user.is_authenticated:
        return failure("Connectez-vous pour continuer.", 401)
    if request.user.is_superuser or not request.user.is_active or owner_data(request) is None:
        return failure("Accès réservé aux comptes clients et fermiers.", 403)
    if limited(request, "password-change", 10, str(request.user.pk)):
        return failure("Trop de tentatives. Réessayez dans quelques minutes.", 429)
    data = body(request) or {}
    old, new = data.get("current_password"), data.get("new_password")
    if not all(isinstance(p, str) and 0 < len(p) <= 128 for p in (old, new)):
        return failure("Vérifiez les mots de passe.")
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=request.user.pk)
        if not user.is_active or user.is_superuser:
            return failure("Accès refusé.", 403)
        if not user.check_password(old):
            return failure("Mot de passe actuel incorrect.")
        if old == new:
            return failure("Choisissez un nouveau mot de passe différent.")
        try:
            validate_client_password(new, user)
        except ValidationError as exc:
            return failure(" ".join(exc.messages))
        user.set_password(new)
        user.save(update_fields=["password"])
    update_session_auth_hash(request, user)
    return JsonResponse(session_data(request))
