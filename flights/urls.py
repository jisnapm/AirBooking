from django.urls import path
from flights import views as v 


urlpatterns = [
    path("flights/search/", v.FlightSearchView.as_view()),
    path("flights/<int:pk>/", v.FlightDetailView.as_view()),
    path("bookings/", v.BookingListCreateView.as_view()),
    path("bookings/<int:pk>/", v.BookingDetailView.as_view()),
    path("bookings/<int:pk>/cancel/", v.BookingCancelView.as_view()),
    path("flights/<int:pk>/live/", v.FlightLiveView.as_view()),
]