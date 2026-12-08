from django.urls import path
from .views import overview, create_farm, create_house, create_flock

urlpatterns = [
    path("overview/", overview),
    path("farms/", create_farm),
    path("houses/", create_house),
    path("lots/", create_flock),
]
