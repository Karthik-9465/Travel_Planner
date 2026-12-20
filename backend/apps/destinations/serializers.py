from rest_framework import serializers
from .models import Attraction, Destination, DestinationCategory, Hotel, Restaurant


class DestinationCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = DestinationCategory
        fields = ("id", "name", "slug", "description", "icon_name")


class AttractionSerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)

    class Meta:
        model = Attraction
        fields = (
            "id",
            "destination",
            "destination_name",
            "name",
            "category",
            "description",
            "latitude",
            "longitude",
            "estimated_cost",
            "currency",
            "suggested_duration_minutes",
            "opening_hours_note",
            "is_verified",
            "rating",
            "image_url",
            "source",
        )


class HotelSerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)

    class Meta:
        model = Hotel
        fields = (
            "id",
            "destination",
            "destination_name",
            "name",
            "category",
            "description",
            "address",
            "latitude",
            "longitude",
            "price_per_night",
            "currency",
            "rating",
            "amenities",
            "image_url",
            "source",
        )


class RestaurantSerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)

    class Meta:
        model = Restaurant
        fields = (
            "id",
            "destination",
            "destination_name",
            "name",
            "cuisine_type",
            "price_level",
            "description",
            "address",
            "latitude",
            "longitude",
            "average_cost",
            "currency",
            "rating",
            "image_url",
            "source",
        )


class DestinationListSerializer(serializers.ModelSerializer):
    categories = DestinationCategorySerializer(many=True, read_only=True)

    class Meta:
        model = Destination
        fields = (
            "id",
            "name",
            "slug",
            "country",
            "region",
            "short_tagline",
            "description",
            "image_url",
            "categories",
            "interests_tags",
            "best_time_to_visit",
            "is_verified_info",
            "data_source",
            "estimated_daily_budget",
            "currency",
            "latitude",
            "longitude",
            "popularity_score",
            "average_rating",
            "rating_count",
            "is_featured",
        )


class DestinationDetailSerializer(DestinationListSerializer):
    attractions = AttractionSerializer(many=True, read_only=True)
    hotels = HotelSerializer(many=True, read_only=True)
    restaurants = RestaurantSerializer(many=True, read_only=True)

    class Meta(DestinationListSerializer.Meta):
        fields = DestinationListSerializer.Meta.fields + (
            "gallery_urls",
            "travel_tips",
            "ideal_for",
            "adventure_level",
            "nature_level",
            "historical_level",
            "beach_level",
            "cultural_level",
            "food_level",
            "shopping_level",
            "attractions",
            "hotels",
            "restaurants",
        )


class DestinationWriteSerializer(serializers.ModelSerializer):
    category_ids = serializers.PrimaryKeyRelatedField(
        many=True, queryset=DestinationCategory.objects.all(), source="categories", required=False
    )

    class Meta:
        model = Destination
        fields = (
            "id",
            "name",
            "slug",
            "country",
            "region",
            "short_tagline",
            "description",
            "image_url",
            "gallery_urls",
            "category_ids",
            "interests_tags",
            "best_time_to_visit",
            "is_verified_info",
            "data_source",
            "estimated_daily_budget",
            "currency",
            "latitude",
            "longitude",
            "popularity_score",
            "travel_tips",
            "ideal_for",
            "adventure_level",
            "nature_level",
            "historical_level",
            "beach_level",
            "cultural_level",
            "food_level",
            "shopping_level",
            "is_featured",
            "is_active",
        )
