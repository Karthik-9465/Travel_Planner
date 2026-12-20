from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from common.models import TimeStampedModel


class DestinationCategory(TimeStampedModel):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True)
    description = models.TextField(blank=True)
    icon_name = models.CharField(max_length=50, default="compass")

    class Meta:
        db_table = "destinations_destinationcategory"
        verbose_name_plural = "Destination categories"
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Destination(TimeStampedModel):
    name = models.CharField(max_length=150, db_index=True)
    slug = models.SlugField(max_length=170, unique=True)
    country = models.CharField(max_length=100, db_index=True)
    region = models.CharField(max_length=100, blank=True, db_index=True)
    short_tagline = models.CharField(max_length=220, blank=True)
    description = models.TextField()
    image_url = models.URLField(max_length=500)
    gallery_urls = models.JSONField(default=list, blank=True)
    categories = models.ManyToManyField(DestinationCategory, related_name="destinations", blank=True)
    interests_tags = models.JSONField(default=list, blank=True)

    best_time_to_visit = models.CharField(max_length=120, blank=True)
    is_verified_info = models.BooleanField(default=False)
    data_source = models.CharField(max_length=50, default="curated_seed")

    estimated_daily_budget = models.DecimalField(max_digits=10, decimal_places=2, db_index=True)
    currency = models.CharField(max_length=3, default="INR")
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)

    popularity_score = models.FloatField(default=50.0, db_index=True)
    travel_tips = models.JSONField(default=list, blank=True)
    ideal_for = models.JSONField(default=list, blank=True)

    # Content feature attributes for ML recommendation engine (1-5 scale)
    adventure_level = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    nature_level = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    historical_level = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    beach_level = models.PositiveSmallIntegerField(default=1, validators=[MinValueValidator(1), MaxValueValidator(5)])
    cultural_level = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    food_level = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])
    shopping_level = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(5)])

    average_rating = models.FloatField(default=0.0, db_index=True)
    rating_count = models.PositiveIntegerField(default=0)
    is_featured = models.BooleanField(default=False, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "destinations_destination"
        ordering = ["-popularity_score", "name"]
        indexes = [
            models.Index(fields=["country", "estimated_daily_budget"]),
            models.Index(fields=["is_active", "is_featured"]),
        ]

    def __str__(self) -> str:
        return f"{self.name}, {self.country}"


class Attraction(TimeStampedModel):
    destination = models.ForeignKey(Destination, on_delete=models.CASCADE, related_name="attractions")
    name = models.CharField(max_length=160, db_index=True)
    category = models.CharField(max_length=80, db_index=True)
    description = models.TextField()
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    estimated_cost = models.DecimalField(max_digits=8, decimal_places=2, default=0.00)
    currency = models.CharField(max_length=3, default="INR")
    suggested_duration_minutes = models.PositiveIntegerField(default=90)
    opening_hours_note = models.CharField(max_length=160, default="Estimated daytime hours — verify locally")
    is_verified = models.BooleanField(default=False)
    rating = models.FloatField(default=4.4)
    image_url = models.URLField(max_length=500, blank=True)
    source = models.CharField(max_length=40, default="curated_seed")

    class Meta:
        db_table = "destinations_attraction"
        ordering = ["-rating", "name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.destination.name})"


class Hotel(TimeStampedModel):
    TIER_CHOICES = [
        ("budget", "Budget"),
        ("midrange", "Mid-range"),
        ("boutique", "Boutique"),
        ("luxury", "Luxury"),
        ("apartment", "Apartment"),
    ]
    destination = models.ForeignKey(Destination, on_delete=models.CASCADE, related_name="hotels")
    name = models.CharField(max_length=160, db_index=True)
    category = models.CharField(max_length=20, choices=TIER_CHOICES, default="midrange", db_index=True)
    description = models.TextField()
    address = models.CharField(max_length=240)
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    price_per_night = models.DecimalField(max_digits=9, decimal_places=2, db_index=True)
    currency = models.CharField(max_length=3, default="INR")
    rating = models.FloatField(default=4.3, db_index=True)
    amenities = models.JSONField(default=list, blank=True)
    image_url = models.URLField(max_length=500, blank=True)
    source = models.CharField(max_length=40, default="curated_seed")

    class Meta:
        db_table = "destinations_hotel"
        ordering = ["-rating", "price_per_night"]

    def __str__(self) -> str:
        return f"{self.name} ({self.destination.name})"


class Restaurant(TimeStampedModel):
    PRICE_LEVEL_CHOICES = [
        ("budget", "Budget ($)"),
        ("moderate", "Moderate ($$)"),
        ("upscale", "Upscale ($$$)"),
        ("fine_dining", "Fine Dining ($$$$)"),
    ]
    destination = models.ForeignKey(Destination, on_delete=models.CASCADE, related_name="restaurants")
    name = models.CharField(max_length=160, db_index=True)
    cuisine_type = models.CharField(max_length=80, db_index=True)
    price_level = models.CharField(max_length=20, choices=PRICE_LEVEL_CHOICES, default="moderate", db_index=True)
    description = models.TextField()
    address = models.CharField(max_length=240)
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    average_cost = models.DecimalField(max_digits=8, decimal_places=2, default=25.00)
    currency = models.CharField(max_length=3, default="INR")
    rating = models.FloatField(default=4.4, db_index=True)
    image_url = models.URLField(max_length=500, blank=True)
    source = models.CharField(max_length=40, default="curated_seed")

    class Meta:
        db_table = "destinations_restaurant"
        ordering = ["-rating", "average_cost"]

    def __str__(self) -> str:
        return f"{self.name} ({self.destination.name})"
