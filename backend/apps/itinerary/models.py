from django.core.validators import MinValueValidator
from django.db import models
from apps.destinations.models import Attraction
from apps.trips.models import Trip
from common.models import TimeStampedModel


class Itinerary(TimeStampedModel):
    trip = models.OneToOneField(Trip, on_delete=models.CASCADE, related_name="itinerary")
    title = models.CharField(max_length=180)
    summary = models.TextField(blank=True)
    generation_mode = models.CharField(max_length=40, default="ai_structured_planner")

    class Meta:
        db_table = "itinerary_itinerary"

    def __str__(self) -> str:
        return f"Itinerary({self.trip.title})"


class ItineraryDay(TimeStampedModel):
    itinerary = models.ForeignKey(Itinerary, on_delete=models.CASCADE, related_name="days")
    day_number = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)])
    date = models.DateField()
    title = models.CharField(max_length=160)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "itinerary_itineraryday"
        unique_together = ("itinerary", "day_number")
        ordering = ["day_number"]

    def __str__(self) -> str:
        return f"Day {self.day_number}: {self.title}"


class ItineraryActivity(TimeStampedModel):
    SLOT_CHOICES = [
        ("morning", "Morning"),
        ("afternoon", "Afternoon"),
        ("evening", "Evening"),
    ]
    day = models.ForeignKey(ItineraryDay, on_delete=models.CASCADE, related_name="activities")
    time_slot = models.CharField(max_length=20, choices=SLOT_CHOICES, default="morning")
    start_time = models.CharField(max_length=10, default="09:00")
    end_time = models.CharField(max_length=10, default="11:30")
    duration_minutes = models.PositiveIntegerField(default=120)
    title = models.CharField(max_length=180)
    description = models.TextField()
    category = models.CharField(max_length=80, default="Sightseeing")
    location_name = models.CharField(max_length=180)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    estimated_cost = models.DecimalField(max_digits=9, decimal_places=2, default=0.00)
    currency = models.CharField(max_length=3, default="USD")
    travel_considerations = models.CharField(
        max_length=240,
        default="Suggested schedule & cost estimate — verify local opening hours prior to visit.",
    )
    order_index = models.PositiveSmallIntegerField(default=0)
    is_estimate = models.BooleanField(default=True)
    attraction = models.ForeignKey(
        Attraction, on_delete=models.SET_NULL, null=True, blank=True, related_name="itinerary_uses"
    )

    class Meta:
        db_table = "itinerary_itineraryactivity"
        ordering = ["order_index", "start_time", "id"]

    def __str__(self) -> str:
        return f"{self.title} ({self.time_slot})"
