from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from accounts.views import LoginView, RegisterView

urlpatterns = [
    path("register/", RegisterView.as_view()),
    path("login/", LoginView.as_view()),
    path("token/refresh/", TokenRefreshView.as_view()),
]