from django.urls import path
from .views import overview, create_farm, create_house, create_flock, update_house, update_cycle, rename_flock

from .production import daily, save_daily, daily_context, daily_summary

from .inventory import stock_overview, create_item, move_stock, health_overview, create_task, complete_task

from .hatchery import hatch_overview, receive, incubate, reading, candle, finish

from .finance import finance_report, finance_overview, create_sale, pay_sale, create_expense

from .reporting import production_report, notifications

urlpatterns = [
    path('daily/context/',daily_context),
    path('daily/summary/',daily_summary),
    path('reports/production/', production_report),
    path('notifications/', notifications),
    path('finance/', finance_overview),
    path('finance/report/', finance_report),
    path('finance/sales/', create_sale),
    path('finance/payments/', pay_sale),
    path('finance/expenses/', create_expense),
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
    path("houses/update/", update_house),
    path("lots/cycle/", update_cycle),
    path("lots/rename/", rename_flock),
]
