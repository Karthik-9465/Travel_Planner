from django.conf import settings
from django.db import models
from apps.destinations.models import Destination
from common.models import TimeStampedModel


class RecommendationLog(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="recommendation_logs")
    destination = models.ForeignKey(Destination, on_delete=models.CASCADE, related_name="recommendation_logs")
    hybrid_score = models.FloatField()
    content_score = models.FloatField()
    collaborative_score = models.FloatField(default=0.0)
    collaborative_active = models.BooleanField(default=False)
    rank_position = models.PositiveSmallIntegerField()
    explanation = models.TextField()
    algorithm_version = models.CharField(max_length=40, default="hybrid-v1.0")

    class Meta:
        db_table = "recommendations_recommendationlog"
        ordering = ["-created_at", "rank_position"]
        indexes = [models.Index(fields=["user", "-created_at"])]

    def __str__(self) -> str:
        return f"Rec({self.user_id} -> {self.destination.name}: {self.hybrid_score:.3f})"
