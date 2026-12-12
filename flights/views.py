import random

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from flights.models import Booking, Flight, FlightStatus, PaymentStatus
from flights.serializers import BookingSerializer, FlightSerializer


class PaymentFailed(Exception):
    pass


def simulate_payment():
    # Succeeds 90% of the time
    return random.random() > 0.1



class FlightSearchView(APIView):
    def get(self, request):
        params = request.query_params
        qs = Flight.objects.filter(departure_time__gte=timezone.now())

        origin = params.get("origin")
        destination = params.get("destination")
        date = params.get("date")
        available = params.get("available")

        if origin:
            qs = qs.filter(origin__iexact=origin)
        if destination:
            qs = qs.filter(destination__iexact=destination)
        if date:
            parsed = parse_date(date)
            if parsed is None:
                return Response(
                    {"error": "Invalid date. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            qs = qs.filter(departure_time__date=parsed)
        if available == "true":
            qs = qs.filter(available_seats__gt=0)

        serializer = FlightSerializer(qs, many=True)
        return Response(serializer.data)


class FlightDetailView(APIView):
    def get(self, request, pk):
        flight = get_object_or_404(Flight, pk=pk)
        return Response(FlightSerializer(flight).data)


class BookingListCreateView(APIView):
    def get(self, request):
        bookings = Booking.objects.filter(user=request.user).select_related("flight")
        return Response(BookingSerializer(bookings, many=True).data)

    def post(self, request):
        serializer = BookingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        flight_id = serializer.validated_data["flight_id"]
        seats = serializer.validated_data["seats"]

        try:
            with transaction.atomic():
                flight = Flight.objects.select_for_update().filter(pk=flight_id).first()
                if flight is None:
                    return Response({"error": "Flight not found."}, status=status.HTTP_404_NOT_FOUND)
                if flight.status == FlightStatus.CANCELLED:
                    return Response({"error": "This flight is cancelled."}, status=status.HTTP_400_BAD_REQUEST)
                if flight.departure_time <= timezone.now():
                    return Response({"error": "This flight has already departed."}, status=status.HTTP_400_BAD_REQUEST)
                if flight.available_seats < seats:
                    return Response(
                        {"error": f"Only {flight.available_seats} seat(s) left."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                flight.available_seats -= seats
                flight.save(update_fields=["available_seats"])

                if not simulate_payment():
                    raise PaymentFailed()

                booking = Booking.objects.create(
                    user=request.user,
                    flight=flight,
                    seats_booked=seats,
                    total_price=flight.price * seats,
                    payment_status=PaymentStatus.PAID,
                )
        except PaymentFailed:
            return Response(
                {"error": "Payment failed. No seats were reserved."},
                status=status.HTTP_402_PAYMENT_REQUIRED,
            )

        return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class BookingDetailView(APIView):
    def get(self, request, pk):
        booking = get_object_or_404(
            Booking.objects.select_related("flight"),
            pk=pk,user=request.user,
            )
        return Response(BookingSerializer(booking).data)