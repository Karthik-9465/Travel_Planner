
from django.conf import settings
from django.db import models

from apps.destinations.models import Attraction, Destination, Hotel
from apps.trips.models import Trip
from common.models import TimeStampedModel


class Wishlist(TimeStampedModel):
    ITEM_TYPE_CHOICES = [
        ("destination", "Destination"),
        ("attraction", "Attraction"),
        ("hotel", "Hotel"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="wishlist_items",
    )
    item_type = models.CharField(
        max_length=20,
        choices=ITEM_TYPE_CHOICES,
        db_index=True,
    )
    destination = models.ForeignKey(
        Destination,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="wishlisted_by",
    )
    attraction = models.ForeignKey(
        Attraction,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="wishlisted_by",
    )
    hotel = models.ForeignKey(
        Hotel,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="wishlisted_by",
    )
    notes = models.CharField(max_length=240, blank=True)

    class Meta:
        db_table = "wishlist_wishlist"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "destination"],
                name="uniq_wishlist_user_dest",
            ),
            models.UniqueConstraint(
                fields=["user", "attraction"],
                name="uniq_wishlist_user_attr",
            ),
            models.UniqueConstraint(
                fields=["user", "hotel"],
                name="uniq_wishlist_user_hotel",
            ),
        ]

    def __str__(self) -> str:
        return f"Wishlist({self.user_id}, {self.item_type})"


class SavedTrip(TimeStampedModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_trips",
    )
    trip = models.ForeignKey(
        Trip,
        on_delete=models.CASCADE,
        related_name="saved_entries",
    )
    folder_name = models.CharField(max_length=80, default="General")
    notes = models.CharField(max_length=240, blank=True)

    class Meta:
        db_table = "wishlist_savedtrip"
        unique_together = ("user", "trip")
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"SavedTrip({self.user_id}, {self.trip_id})"
