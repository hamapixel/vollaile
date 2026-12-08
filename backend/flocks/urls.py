from django.urls import path
from .views import overview, create_farm, create_house, create_flock

from .production import daily, save_daily

urlpatterns = [
    path('daily/', daily),
    path('daily/save/', save_daily),
    path("overview/", overview),
    path("farms/", create_farm),
    path("houses/", create_house),
    path("lots/", create_flock),
]
