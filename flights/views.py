import random

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAdminUser
from django.db.models import Count, Sum, Q

from flights.models import Booking, Flight, FlightStatus, PaymentStatus, BookingStatus
from flights.serializers import BookingSerializer, FlightSerializer, FlightStatusSerializer
from accounts.models import User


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
            try:
                parsed = parse_date(date)
            except ValueError:
                parsed = None
            if parsed is None:
                return Response({"error": "Invalid date. Use YYYY-MM-DD."}, status=status.HTTP_400_BAD_REQUEST)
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


class BookingCancelView(APIView):
    def post(self, request, pk):
        with transaction.atomic():
            booking = Booking.objects.select_for_update().filter(pk=pk, user=request.user).first()
            if booking is None:
                return Response({"error": "Booking not found."}, status=status.HTTP_404_NOT_FOUND)
            if booking.status == BookingStatus.CANCELLED:
                return Response({"error": "This booking is already cancelled."}, status=status.HTTP_400_BAD_REQUEST)

            flight = Flight.objects.select_for_update().get(pk=booking.flight_id)
            if flight.departure_time <= timezone.now():
                return Response(
                    {"error": "This flight has already departed and can't be cancelled."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Give the seats back (never above the flight's capacity)
            flight.available_seats = min(flight.available_seats + booking.seats_booked, flight.total_seats)
            flight.save(update_fields=["available_seats"])

            booking.status = BookingStatus.CANCELLED
            if booking.payment_status == PaymentStatus.PAID:
                booking.payment_status = PaymentStatus.REFUNDED
            booking.save(update_fields=["status", "payment_status"])

        booking = Booking.objects.select_related("flight").get(pk=booking.pk)
        return Response(BookingSerializer(booking).data)
    

class AdminFlightListCreateView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        return Response(FlightSerializer(Flight.objects.all(), many=True).data)

    def post(self, request):
        serializer = FlightSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class AdminFlightDetailView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request, pk):
        flight = get_object_or_404(Flight, pk=pk)
        return Response(FlightSerializer(flight).data)

    def put(self, request, pk):
        flight = get_object_or_404(Flight, pk=pk)
        serializer = FlightSerializer(flight, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        flight = get_object_or_404(Flight, pk=pk)
        if flight.bookings.exists():
            return Response(
                {"error": "This flight has bookings and can't be deleted. Mark it as cancelled instead."},
                status=status.HTTP_409_CONFLICT,
            )
        flight.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

class AdminFlightStatusView(APIView):
    permission_classes = [IsAdminUser]

    def put(self, request, pk):
        flight = get_object_or_404(Flight, pk=pk)
        serializer = FlightStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        flight.status = serializer.validated_data["status"]
        flight.save(update_fields=["status"])
        return Response(FlightSerializer(flight).data)


class AdminStatsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        revenue = Booking.objects.filter(payment_status=PaymentStatus.PAID).aggregate(
            total=Sum("total_price")
        )["total"]
        per_flight = Flight.objects.annotate(
            booking_count=Count("bookings", filter=Q(bookings__status=BookingStatus.CONFIRMED))
        ).values("id", "flight_no", "origin", "destination", "booking_count")
        users = {"pending": 0, "approved": 0, "rejected": 0}
        for row in User.objects.values("approval_status").annotate(count=Count("id")):
            users[row["approval_status"]] = row["count"]

        return Response({
            "total_bookings": Booking.objects.filter(status=BookingStatus.CONFIRMED).count(),
            "cancelled_bookings": Booking.objects.filter(status=BookingStatus.CANCELLED).count(),
            "total_revenue": revenue or 0,
            "bookings_per_flight": list(per_flight),
            "users_by_status": users,
        })