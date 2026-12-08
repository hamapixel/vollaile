from django.urls import path
from .views import overview, create_farm, create_house, create_flock

from .production import daily, save_daily

from .inventory import stock_overview, create_item, move_stock, health_overview, create_task, complete_task

from .hatchery import hatch_overview, receive, incubate, reading, candle, finish

urlpatterns = [
    path('hatch/', hatch_overview),
    path('hatch/receive/', receive),
    path('hatch/incubate/', incubate),
    path('hatch/reading/', reading),
    path('hatch/candle/', candle),
    path('hatch/finish/', finish),
    path('stock/', stock_overview),
    path('stock/items/', create_item),
    path('stock/move/', move_stock),
    path('health/', health_overview),
    path('health/tasks/', create_task),
    path('health/complete/', complete_task),
    path('daily/', daily),
    path('daily/save/', save_daily),
    path("overview/", overview),
    path("farms/", create_farm),
    path("houses/", create_house),
    path("lots/", create_flock),
]
