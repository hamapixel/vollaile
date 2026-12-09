from django.urls import include, path
from core.views import live, ready

from accounts.admin import platform

urlpatterns = [
    path('api/v1/platform/',include('accounts.platform_urls')),
    path('administration/', platform.urls),
    path('api/v1/flocks/', include('flocks.urls')),
    path('api/v1/auth/', include('accounts.urls')),
    path("api/v1/health/live/", live),
    path("api/v1/health/ready/", ready),
]
