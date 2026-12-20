from rest_framework import serializers
from apps.destinations.serializers import DestinationListSerializer
from .models import Trip, TripTraveler


class TripTravelerSerializer(serializers.ModelSerializer):
    class Meta:
        model = TripTraveler
        fields = ("id", "name", "age_group", "email", "notes")


class TripSerializer(serializers.ModelSerializer):
    destination_detail = DestinationListSerializer(source="destination", read_only=True)
    duration_days = serializers.IntegerField(read_only=True)
    travelers = TripTravelerSerializer(many=True, required=False)
    has_itinerary = serializers.SerializerMethodField()

    class Meta:
        model = Trip
        fields = (
            "id",
            "title",
            "starting_location",
            "destination",
            "destination_detail",
            "departure_date",
            "return_date",
            "duration_days",
            "travelers_count",
            "travel_type",
            "total_budget",
            "currency",
            "interests",
            "preferred_transport",
            "accommodation_preference",
            "status",
            "share_token",
            "is_shared",
            "notes",
            "travelers",
            "has_itinerary",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "share_token", "created_at", "updated_at")

    def get_has_itinerary(self, obj) -> bool:
        return hasattr(obj, "itinerary")

    def validate(self, attrs):
        dep = attrs.get("departure_date", getattr(self.instance, "departure_date", None))
        ret = attrs.get("return_date", getattr(self.instance, "return_date", None))
        if dep and ret:
            if ret < dep:
                raise serializers.ValidationError({"return_date": "Return date cannot be earlier than departure date."})
            if (ret - dep).days + 1 > 60:
                raise serializers.ValidationError({"return_date": "Trip duration cannot exceed 60 days."})
        travelers_count = attrs.get("travelers_count", getattr(self.instance, "travelers_count", 1))
        if travelers_count < 1 or travelers_count > 50:
            raise serializers.ValidationError({"travelers_count": "Travelers count must be between 1 and 50."})
        budget = attrs.get("total_budget", getattr(self.instance, "total_budget", 0))
        if budget is not None and budget < 0:
            raise serializers.ValidationError({"total_budget": "Total budget cannot be negative."})
        return attrs

    def create(self, validated_data):
        travelers_data = validated_data.pop("travelers", [])
        trip = Trip.objects.create(**validated_data)
        for t in travelers_data:
            TripTraveler.objects.create(trip=trip, **t)
        return trip

    def update(self, instance, validated_data):
        travelers_data = validated_data.pop("travelers", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        if travelers_data is not None:
            instance.travelers.all().delete()
            for t in travelers_data:
                TripTraveler.objects.create(trip=instance, **t)
        return instance


class SharedTripPublicSerializer(serializers.ModelSerializer):
    """Sanitized read-only representation for controlled sharing links (no user PII)."""

    destination_detail = DestinationListSerializer(source="destination", read_only=True)
    duration_days = serializers.IntegerField(read_only=True)
    itinerary = serializers.SerializerMethodField()

    class Meta:
        model = Trip
        fields = (
            "title",
            "starting_location",
            "destination_detail",
            "departure_date",
            "return_date",
            "duration_days",
            "travelers_count",
            "travel_type",
            "total_budget",
            "currency",
            "interests",
            "preferred_transport",
            "accommodation_preference",
            "status",
            "notes",
            "itinerary",
        )

    def get_itinerary(self, obj):
        if not hasattr(obj, "itinerary"):
            return None
        from apps.itinerary.serializers import ItinerarySerializer

        return ItinerarySerializer(obj.itinerary).data
