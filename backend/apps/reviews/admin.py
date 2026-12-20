from django.contrib import admin
from .models import DestinationRating, DestinationReview


@admin.register(DestinationRating)
class DestinationRatingAdmin(admin.ModelAdmin):
    list_display = ("user", "destination", "score", "updated_at")


@admin.register(DestinationReview)
class DestinationReviewAdmin(admin.ModelAdmin):
    list_display = ("user", "destination", "title", "is_approved", "is_flagged", "created_at")
    list_filter = ("is_approved", "is_flagged")
