from django.urls import path
from . import views
from .documents import save_document_settings
from .workers import workers, create_worker, change_worker

urlpatterns = [
    path('workers/',workers),
    path('workers/create/',create_worker),
    path('workers/change/',change_worker),
    path('document-settings/',save_document_settings),
    path("session/", views.session),
    path("register/", views.register),
    path("login/", views.sign_in),
    path("logout/", views.sign_out),
    path("profile/", views.profile),
    path("change-password/", views.change_password),
]
