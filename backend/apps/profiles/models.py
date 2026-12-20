from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from common.models import TimeStampedModel


class UserProfile(TimeStampedModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    full_name = models.CharField(max_length=150, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    country = models.CharField(max_length=100, blank=True)
    bio = models.TextField(blank=True)
    preferred_currency = models.CharField(max_length=3, default="USD")
    avatar_url = models.URLField(blank=True)
    onboarding_completed = models.BooleanField(default=False)

    class Meta:
        db_table = "profiles_userprofile"

    def __str__(self) -> str:
        return f"Profile({self.user.email})"


class TravelPreference(TimeStampedModel):
    ACCOMMODATION_CHOICES = [
        ("budget", "Budget / Hostel"),
        ("midrange", "Mid-range Hotel"),
        ("boutique", "Boutique Stay"),
        ("luxury", "Luxury Resort"),
        ("apartment", "Vacation Rental"),
    ]
    TRANSPORT_CHOICES = [
        ("flight", "Flight"),
        ("train", "Train / Rail"),
        ("car", "Rental Car / Road Trip"),
        ("public_transit", "Public Transit"),
        ("mixed", "Mixed Transport"),
    ]
    GROUP_CHOICES = [
        ("solo", "Solo"),
        ("couple", "Couple"),
        ("family", "Family"),
        ("group", "Friends / Group"),
    ]
    PACE_CHOICES = [
        ("relaxed", "Relaxed"),
        ("balanced", "Balanced"),
        ("packed", "Fast-Paced"),
    ]

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="travel_preferences")
    preferred_destinations = models.JSONField(default=list, blank=True)
    travel_interests = models.JSONField(default=list, blank=True)

    adventure_score = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    nature_score = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    historical_score = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    beach_score = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    cultural_score = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    food_score = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    shopping_score = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])

    budget_min = models.DecimalField(max_digits=10, decimal_places=2, default=50.00)
    budget_max = models.DecimalField(max_digits=10, decimal_places=2, default=250.00)
    currency = models.CharField(max_length=3, default="USD")

    preferred_accommodation = models.CharField(max_length=20, choices=ACCOMMODATION_CHOICES, default="midrange")
    preferred_transport = models.CharField(max_length=20, choices=TRANSPORT_CHOICES, default="mixed")
    travel_group_type = models.CharField(max_length=20, choices=GROUP_CHOICES, default="couple")
    trip_pace = models.CharField(max_length=20, choices=PACE_CHOICES, default="balanced")
    preferred_duration_days = models.PositiveSmallIntegerField(default=5, validators=[MinValueValidator(1), MaxValueValidator(60)])

    class Meta:
        db_table = "profiles_travelpreference"

    def __str__(self) -> str:
        return f"Preferences({self.user.email})"
