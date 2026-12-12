from rest_framework import serializers
from flights.models import Flight, Booking, FlightStatus


class FlightSerializer(serializers.ModelSerializer):
    class Meta:
        model = Flight
        fields = "__all__"


class BookingSerializer(serializers.ModelSerializer):
    flight = FlightSerializer(read_only=True)                 # output: full flight details
    flight_id = serializers.IntegerField(write_only=True)     
    seats = serializers.IntegerField(
        write_only=True, min_value=1, max_value=9
    )                                                         

    class Meta:
        model = Booking
        fields = (
            "id", "booking_reference", "flight", "flight_id", "seats",
            "seats_booked", "total_price", "payment_status", "created_at",
        )
        read_only_fields = (
            "id", "booking_reference", "seats_booked",
            "total_price", "payment_status", "created_at",
        )

class FlightStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=FlightStatus.choices)

    def validate(self, attrs):
        departure = attrs.get("departure_time", getattr(self.instance, "departure_time", None))
        arrival = attrs.get("arrival_time", getattr(self.instance, "arrival_time", None))
        if departure and arrival and arrival <= departure:
            raise serializers.ValidationError("Arrival time must be after departure time.")
        return attrs