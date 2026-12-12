from django.contrib import admin
from flights.models import Booking, Flight


@admin.register(Flight)
class FlightAdmin(admin.ModelAdmin):
    list_display = ("flight_no", "origin", "destination", "departure_time", "status", "available_seats")
    list_filter = ("status", "origin", "destination")


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ("booking_reference", "user", "flight", "seats_booked", "total_price", "payment_status")
    list_filter = ("payment_status",)