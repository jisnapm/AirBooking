from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.models import User
from flights.models import Flight, FlightStatus

AIRLINES = [
    ("AI", "Air India"),
    ("6E", "IndiGo"),
    ("UK", "Vistara"),
    ("SG", "SpiceJet"),
    ("QP", "Akasa Air"),
]

# (origin, destination, duration in minutes)
ROUTES = [
    ("COK", "DEL", 190), ("DEL", "COK", 190),
    ("COK", "BLR", 75), ("BLR", "COK", 75),
    ("DEL", "BOM", 125), ("BOM", "DEL", 125),
    ("COK", "BOM", 110), ("BLR", "DEL", 170),
    ("MAA", "COK", 80), ("HYD", "BLR", 80),
]

DEPARTURE_HOURS = [6, 9, 13, 17, 21]


class Command(BaseCommand):
    help = "Create demo users and sample flights (safe to run more than once)."

    def handle(self, *args, **options):
        self.create_users()
        created = self.create_flights()
        self.stdout.write(self.style.SUCCESS(f"Flights created: {created} (existing ones were left untouched)"))
        self.stdout.write("")
        self.stdout.write("Demo accounts:")
        self.stdout.write("  admin         / Admin@12345    (admin, approved)")
        self.stdout.write("  demo          / Demo@12345     (user, approved)")
        self.stdout.write("  pending_user  / Pending@12345  (user, waiting for approval)")

    def create_users(self):
        if not User.objects.filter(username="admin").exists():
            # The model's save() marks superusers as approved automatically.
            User.objects.create_superuser("admin", "admin@airbooking.local", "Admin@12345")
        if not User.objects.filter(username="demo").exists():
            User.objects.create_user(
                "demo", "demo@airbooking.local", "Demo@12345", approval_status="approved"
            )
        if not User.objects.filter(username="pending_user").exists():
            User.objects.create_user("pending_user", "pending@airbooking.local", "Pending@12345")

    def create_flights(self):
        now = timezone.now().replace(minute=0, second=0, microsecond=0)
        created = 0
        for i in range(20):
            origin, destination, minutes = ROUTES[i % len(ROUTES)]
            code, airline = AIRLINES[i % len(AIRLINES)]
            departure = now + timedelta(days=1 + i // 3)
            departure = departure.replace(hour=DEPARTURE_HOURS[i % len(DEPARTURE_HOURS)])
            arrival = departure + timedelta(minutes=minutes)
            price = Decimal(round((minutes * 25 + (i % 4) * 300) / 50) * 50)
            total = 100 + (i % 4) * 30

            status = FlightStatus.ON_TIME
            available = total
            if i == 4:
                status = FlightStatus.DELAYED
            elif i == 9:
                status = FlightStatus.CANCELLED
            elif i == 13:
                available = 5   # almost full
            elif i == 17:
                available = 0   # sold out

            _, was_created = Flight.objects.get_or_create(
                flight_no=f"{code}{100 + i * 7}",
                defaults=dict(
                    airline=airline,
                    origin=origin,
                    destination=destination,
                    departure_time=departure,
                    arrival_time=arrival,
                    price=price,
                    total_seats=total,
                    available_seats=available,
                    status=status,
                ),
            )
            created += was_created
        return created