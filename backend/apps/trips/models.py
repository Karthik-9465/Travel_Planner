import uuid
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from apps.destinations.models import Destination
from common.models import TimeStampedModel


class Trip(TimeStampedModel):
    TRAVEL_TYPE_CHOICES = [
        ("solo", "Solo"),
        ("couple", "Couple"),
        ("family", "Family"),
        ("group", "Friends / Group"),
        ("business", "Business / Bleisure"),
    ]
    STATUS_CHOICES = [
        ("planning", "Planning"),
        ("confirmed", "Ready / Confirmed"),
        ("completed", "Completed"),
        ("archived", "Archived"),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="trips")
    title = models.CharField(max_length=160)
    starting_location = models.CharField(max_length=150)
    destination = models.ForeignKey(Destination, on_delete=models.PROTECT, related_name="trips")
    departure_date = models.DateField(db_index=True)
    return_date = models.DateField(db_index=True)
    travelers_count = models.PositiveSmallIntegerField(default=1, validators=[MinValueValidator(1)])
    travel_type = models.CharField(max_length=20, choices=TRAVEL_TYPE_CHOICES, default="couple")
    total_budget = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    currency = models.CharField(max_length=3, default="USD")
    interests = models.JSONField(default=list, blank=True)
    preferred_transport = models.CharField(max_length=40, default="mixed")
    accommodation_preference = models.CharField(max_length=40, default="midrange")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="planning", db_index=True)
    share_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    is_shared = models.BooleanField(default=False)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "trips_trip"
        ordering = ["-departure_date", "-created_at"]
        indexes = [
            models.Index(fields=["user", "status"]),
            models.Index(fields=["user", "departure_date"]),
        ]

    @property
    def duration_days(self) -> int:
        return (self.return_date - self.departure_date).days + 1

    def __str__(self) -> str:
        return f"{self.title} ({self.destination.name})"


class TripTraveler(TimeStampedModel):
    AGE_GROUP_CHOICES = [
        ("adult", "Adult"),
        ("child", "Child"),
        ("senior", "Senior"),
    ]
    trip = models.ForeignKey(Trip, on_delete=models.CASCADE, related_name="travelers")
    name = models.CharField(max_length=120)
    age_group = models.CharField(max_length=20, choices=AGE_GROUP_CHOICES, default="adult")
    email = models.EmailField(blank=True)
    notes = models.CharField(max_length=240, blank=True)

    class Meta:
        db_table = "trips_triptraveler"

    def __str__(self) -> str:
        return f"{self.name} ({self.trip.title})"
