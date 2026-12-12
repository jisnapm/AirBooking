from django.shortcuts import render, get_object_or_404
from rest_framework.views import APIView
from rest_framework.response import Response
from flights.models import Flight, Booking
from flights.serializers import FlightSerializer

# Create your views here.

from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import status

from flights.models import Flight
from flights.serializers import FlightSerializer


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