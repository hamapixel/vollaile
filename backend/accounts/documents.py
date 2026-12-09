import base64
import binascii
import io
import json
from PIL import Image, ImageOps, UnidentifiedImageError
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_POST
from .models import Exploitation
from .views import failure, session_data

LIMITS={"name":150,"address":250,"phone":60,"email":150,"nif":80,"rccm":80,"footer":300}

def clean_logo(value):
    if value=="":
        return ""
    if not isinstance(value,str) or len(value)>1400000:
        raise ValueError("Logo trop volumineux.")
    prefix,sep,encoded=value.partition(",")
    if not sep or prefix not in {"data:image/png;base64","data:image/jpeg;base64","data:image/webp;base64"}:
        raise ValueError("Choisissez un logo PNG, JPEG ou WebP.")
    try:
        raw=base64.b64decode(encoded,validate=True)
        if len(raw)>1000000:
            raise ValueError("Logo limité à 1 Mo.")
        with Image.open(io.BytesIO(raw),formats=["PNG","JPEG","WEBP"]) as image:
            if image.width*image.height>12000000 or getattr(image,"is_animated",False):
                raise ValueError("Image trop grande ou animée.")
            image=ImageOps.exif_transpose(image)
            image.thumbnail((360,360))
            # Re-encode without metadata or executable content.
            out=io.BytesIO()
            image.convert("RGBA").save(out,format="PNG",optimize=True)
            if out.tell()>500000:
                out=io.BytesIO()
                image.convert("RGB").save(out,format="JPEG",quality=85)
                return "data:image/jpeg;base64,"+base64.b64encode(out.getvalue()).decode("ascii")
            return "data:image/png;base64,"+base64.b64encode(out.getvalue()).decode("ascii")
    except (OSError,UnidentifiedImageError,binascii.Error,Image.DecompressionBombError):
        raise ValueError("Logo invalide.")

@never_cache
@require_POST
@csrf_protect
def save_document_settings(request):
    if not request.user.is_authenticated:
        return failure("Connectez-vous pour continuer.",401)
    if request.content_type!="application/json" or len(request.body)>1450000:
        return failure("Données ou logo trop volumineux.")
    try:
        data=json.loads(request.body)
        if not isinstance(data,dict):
            raise ValueError("Données invalides.")
        values={}
        for key,limit in LIMITS.items():
            v=data.get(key,"")
            if not isinstance(v,str) or len(v.strip())>limit:
                raise ValueError("Vérifiez les informations du document.")
            values[key]=v.strip()
        if values["email"]:
            try:
                validate_email(values["email"])
            except ValidationError:
                raise ValueError("Adresse e-mail invalide.")
        values["logo"]=clean_logo(data.get("logo",""))
    except (ValueError,UnicodeError) as exc:
        return failure(str(exc))
    with transaction.atomic():
        e=Exploitation.objects.select_for_update().filter(owner=request.user).first()
        if e is None:
            return failure("Exploitation inaccessible.",403)
        if not e.can_write:
            return failure("Accès en lecture seule. Renouvelez votre abonnement.",403)
        e.document_settings=values
        e.save(update_fields=["document_settings"])
    return JsonResponse(session_data(request))
