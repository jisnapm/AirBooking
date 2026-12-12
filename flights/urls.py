from django.urls import path
from flights.views import FlightDetailView, FlightSearchView


urlpatterns = [
    path("flights/search/", FlightSearchView.as_view()),
    path("flights/<int:pk>/", FlightDetailView.as_view()),
]