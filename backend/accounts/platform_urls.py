from django.urls import path
from . import platform_api as v
urlpatterns=[
    path("session/",v.session),path("login/",v.sign_in),path("logout/",v.sign_out),
    path("overview/",v.overview),path("plans/",v.public_plans),path("plans/update/",v.set_plan),
    path("companies/create/",v.create_company),path("companies/<int:pk>/",v.company_detail),path("companies/<int:pk>/access/",v.change_access),
]
