
from rest_framework import serializers
from .models import Itinerary, ItineraryActivity, ItineraryDay


class ItineraryActivitySerializer(serializers.ModelSerializer):
    day_number = serializers.IntegerField(
        source="day.day_number",
        read_only=True
    )

    class Meta:
        model = ItineraryActivity
        fields = (
            "id",
            "day",
            "day_number",
            "time_slot",
            "start_time",
            "end_time",
            "duration_minutes",
            "title",
            "description",
            "category",
            "location_name",
            "latitude",
            "longitude",
            "estimated_cost",
            "currency",
            "travel_considerations",
            "order_index",
            "is_estimate",
            "attraction",
        )
        read_only_fields = ("id", "day_number")


class ItineraryDaySerializer(serializers.ModelSerializer):
    activities = ItineraryActivitySerializer(many=True, read_only=True)

    class Meta:
        model = ItineraryDay
        fields = (
            "id",
            "day_number",
            "date",
            "title",
            "notes",
            "activities",
        )


class ItinerarySerializer(serializers.ModelSerializer):
    days = ItineraryDaySerializer(many=True, read_only=True)
    trip_title = serializers.CharField(source="trip.title", read_only=True)

    class Meta:
        model = Itinerary
        fields = (
            "id",
            "trip",
            "trip_title",
            "title",
            "summary",
            "generation_mode",
            "days",
            "updated_at",
        )
        read_only_fields = ("id", "updated_at")
