from django.contrib import admin
from django.contrib.admin import AdminSite
from .models import Exploitation
from .views import limited, failure
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect

class PlatformAdmin(AdminSite):
    site_header="Aviculture — Administration"
    site_title="Aviculture Superadmin"
    index_title="Gestion des exploitations"
    @method_decorator(csrf_protect)
    def login(self,request,extra_context=None):
        if request.method=="POST":
            username=request.POST.get("username","")[:150].casefold()
            if limited(request,"platform-login",50) or limited(request,"platform-account",10,username):
                return failure("Trop de tentatives. Réessayez dans quelques minutes.",429)
        return super().login(request,extra_context)

    def has_permission(self,request):
        return request.user.is_active and request.user.is_superuser

platform=PlatformAdmin(name="platform_admin")

@admin.register(Exploitation,site=platform)
class ExploitationAdmin(admin.ModelAdmin):
    list_display=("name","owner","locality","subscription_plan","access_until","status","created_at")
    search_fields=("name","owner__username","locality")
    list_filter=("subscription_plan","suspended","access_until")
    fields=("name","owner","locality","activities","created_at","subscription_plan","access_until","suspended")
    readonly_fields=("name","owner","locality","activities","created_at")
    list_per_page=30
    @admin.display(description="État de l’accès")
    def status(self,obj):
        return {"trial":"Essai","active":"Actif","expired":"Expiré","suspended":"Suspendu"}[obj.access_status]
    def has_add_permission(self,request):
        return False
    def has_delete_permission(self,request,obj=None):
        return False
