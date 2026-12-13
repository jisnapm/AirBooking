import random
import requests
from django.conf import settings
from django.core.cache import cache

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


# ---------- Live flight status: AirLabs first, OpenSky Network as fallback ----------

# IATA airline code -> ICAO callsign prefix used by OpenSky
CALLSIGN_PREFIX = {
    "AI": "AIC",  # Air India
    "6E": "IGO",  # IndiGo
    "UK": "VTI",  # Vistara
    "SG": "SEJ",  # SpiceJet
    "IX": "AXB",  # Air India Express
    "QP": "AKJ",  # Akasa Air
}
OPENSKY_URL = "https://opensky-network.org/api/states/all"
INDIA_BOX = {"lamin": 6, "lomin": 68, "lamax": 36, "lomax": 98}


def fetch_airlabs(flight_no):
    """Live data from AirLabs, or None when there is nothing (so we fall back to OpenSky)."""
    if not settings.AIRLABS_API_KEY:
        return None
    cache_key = f"airlabs:{flight_no}"
    data = cache.get(cache_key)
    if data is None:
        data = {}
        try:
            r = requests.get(
                "https://airlabs.co/api/v9/flight",
                params={"flight_iata": flight_no, "api_key": settings.AIRLABS_API_KEY},
                timeout=5,
            )
            body = r.json()
            if isinstance(body, dict) and not body.get("error"):
                info = body.get("response", body)  # works with or without a wrapper
                if isinstance(info, dict) and info.get("status"):
                    data = {
                        "available": True,
                        "status": info.get("status"),
                        "lat": info.get("lat"),
                        "lng": info.get("lng"),
                        "altitude_m": info.get("alt"),
                        "speed_kmh": info.get("speed"),
                        "updated": info.get("updated"),
                        "source": "AirLabs",
                        "dep_iata": info.get("dep_iata"),
                        "arr_iata": info.get("arr_iata"),
                    }
        except (requests.RequestException, ValueError):
            pass
        cache.set(cache_key, data, 60)
    return data or None


def get_india_states():
    """All aircraft over India from OpenSky, cached 2 min. False = provider failed."""
    states = cache.get("opensky:india")
    if states is None:
        try:
            r = requests.get(OPENSKY_URL, params=INDIA_BOX, timeout=8)
            r.raise_for_status()
            states = r.json().get("states") or []
            cache.set("opensky:india", states, 120)
        except (requests.RequestException, ValueError):
            states = False
            cache.set("opensky:india", False, 300)  # back off for 5 min
    return states


def find_state(states, flight_no):
    flight_no = flight_no.upper().replace(" ", "")
    code, number = flight_no[:2], flight_no[2:]
    prefix = CALLSIGN_PREFIX.get(code)
    if not prefix or not number:
        return None
    wanted = {prefix + number, prefix + number.lstrip("0")}
    for s in states:
        if len(s) > 9 and (s[1] or "").strip().upper() in wanted:
            return s
    return None


class FlightLiveView(APIView):
    """Live position of a flight. Always returns 200 so the page never breaks."""

    def get(self, request, pk):
        flight = Flight.objects.filter(pk=pk).first()
        if not flight:
            return Response({"error": "Flight not found."}, status=404)

        live = fetch_airlabs(flight.flight_no)
        if live:
            dep, arr = live.get("dep_iata"), live.get("arr_iata")
            if dep and arr and (dep != flight.origin or arr != flight.destination):
                return Response({
                    "available": False,
                    "reason": f"The real flight {flight.flight_no} is currently flying {dep} → {arr}, "
                              f"which is a different route from this one.",
                })
            return Response(live)

        states = get_india_states()
        if states is False:
            return Response({"available": False, "reason": "Live data provider is unavailable right now."})

        s = find_state(states, flight.flight_no)
        if s is None:
            return Response({"available": False, "reason": "This flight is not in the air right now."})

        return Response({
            "available": True,
            "status": "on-ground" if s[8] else "en-route",
            "lat": s[6],
            "lng": s[5],
            "altitude_m": s[7],
            "speed_kmh": round(s[9] * 3.6) if s[9] is not None else None,
            "updated": s[4],
            "source": "OpenSky Network",
        })