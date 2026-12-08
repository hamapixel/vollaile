from django.urls import path
from . import views
from .documents import save_document_settings

urlpatterns = [
    path('document-settings/',save_document_settings),
    path("session/", views.session),
    path("register/", views.register),
    path("login/", views.sign_in),
    path("logout/", views.sign_out),
    path("profile/", views.profile),
]
