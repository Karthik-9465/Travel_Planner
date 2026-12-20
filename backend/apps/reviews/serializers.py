from django.db.models import Avg, Count
from rest_framework import serializers
from apps.destinations.models import Destination
from .models import DestinationRating, DestinationReview


def refresh_destination_rating_stats(destination: Destination) -> None:
    agg = DestinationRating.objects.filter(destination=destination).aggregate(
        avg=Avg("score"), count=Count("id")
    )
    destination.average_rating = round(float(agg["avg"] or 0.0), 2)
    destination.rating_count = int(agg["count"] or 0)
    destination.save(update_fields=["average_rating", "rating_count"])


class DestinationRatingSerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)

    class Meta:
        model = DestinationRating
        fields = ("id", "destination", "destination_name", "score", "created_at", "updated_at")
        read_only_fields = ("id", "created_at", "updated_at")


class DestinationReviewSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    destination_name = serializers.CharField(source="destination.name", read_only=True)
    score = serializers.IntegerField(min_value=1, max_value=5, write_only=True, required=False)
    rating_score = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()

    class Meta:
        model = DestinationReview
        fields = (
            "id",
            "destination",
            "destination_name",
            "author_name",
            "title",
            "comment",
            "score",
            "rating_score",
            "is_approved",
            "is_flagged",
            "is_owner",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "is_approved", "is_flagged", "created_at", "updated_at")

    def get_author_name(self, obj) -> str:
        profile = getattr(obj.user, "profile", None)
        if profile and profile.full_name:
            return profile.full_name
        return obj.user.username

    def get_rating_score(self, obj):
        if obj.rating:
            return obj.rating.score
        rating = DestinationRating.objects.filter(user=obj.user, destination=obj.destination).first()
        return rating.score if rating else None

    def get_is_owner(self, obj) -> bool:
        request = self.context.get("request")
        return bool(request and request.user.is_authenticated and obj.user_id == request.user.id)
