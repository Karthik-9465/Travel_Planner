from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from apps.destinations.models import Destination
from common.models import TimeStampedModel


class DestinationRating(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="destination_ratings")
    destination = models.ForeignKey(Destination, on_delete=models.CASCADE, related_name="ratings")
    score = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])

    class Meta:
        db_table = "reviews_destinationrating"
        unique_together = ("user", "destination")
        indexes = [models.Index(fields=["destination", "score"])]

    def __str__(self) -> str:
        return f"{self.user_id} -> {self.destination.name}: {self.score}"


class DestinationReview(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="destination_reviews")
    destination = models.ForeignKey(Destination, on_delete=models.CASCADE, related_name="reviews")
    rating = models.OneToOneField(
        DestinationRating, on_delete=models.SET_NULL, null=True, blank=True, related_name="review"
    )
    title = models.CharField(max_length=150)
    comment = models.TextField()
    is_approved = models.BooleanField(default=True, db_index=True)
    is_flagged = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "reviews_destinationreview"
        ordering = ["-created_at"]
        unique_together = ("user", "destination")

    def __str__(self) -> str:
        return f"Review({self.destination.name} by {self.user_id})"
