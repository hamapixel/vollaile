from django.contrib import admin
from django.contrib.admin import AdminSite
from .models import Exploitation

class PlatformAdmin(AdminSite):
    site_header="Aviculture — Administration"
    site_title="Aviculture Superadmin"
    index_title="Gestion des exploitations"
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
