from django.urls import path

from flights import views as v

urlpatterns = [
    path("flights/", v.AdminFlightListCreateView.as_view()),
    path("flights/<int:pk>/", v.AdminFlightDetailView.as_view()),
    path("flights/<int:pk>/status/", v.AdminFlightStatusView.as_view()),
    path("stats/", v.AdminStatsView.as_view()),
]