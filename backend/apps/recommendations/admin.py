from django.contrib import admin
from .models import RecommendationLog


@admin.register(RecommendationLog)
class RecommendationLogAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "destination",
        "hybrid_score",
        "content_score",
        "collaborative_score",
        "collaborative_active",
        "rank_position",
        "created_at",
    )
    list_filter = ("collaborative_active", "algorithm_version")
