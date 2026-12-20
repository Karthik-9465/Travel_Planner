
from rest_framework import serializers

from apps.destinations.serializers import (
    AttractionSerializer,
    DestinationListSerializer,
    HotelSerializer,
)
from apps.trips.serializers import TripSerializer

from .models import SavedTrip, Wishlist


class WishlistSerializer(serializers.ModelSerializer):
    destination_detail = DestinationListSerializer(
        source="destination",
        read_only=True,
    )
    attraction_detail = AttractionSerializer(
        source="attraction",
        read_only=True,
    )
    hotel_detail = HotelSerializer(
        source="hotel",
        read_only=True,
    )

    class Meta:
        model = Wishlist
        fields = (
            "id",
            "item_type",
            "destination",
            "attraction",
            "hotel",
            "destination_detail",
            "attraction_detail",
            "hotel_detail",
            "notes",
            "created_at",
        )
        read_only_fields = ("id", "created_at")

    def validate(self, attrs):
        # Preserve existing values when fields are omitted in PATCH.
        instance = self.instance

        item_type = attrs.get(
            "item_type",
            getattr(instance, "item_type", None),
        )

        target_map = {
            "destination": attrs.get(
                "destination",
                getattr(instance, "destination", None),
            ),
            "attraction": attrs.get(
                "attraction",
                getattr(instance, "attraction", None),
            ),
            "hotel": attrs.get(
                "hotel",
                getattr(instance, "hotel", None),
            ),
        }

        if item_type not in target_map:
            raise serializers.ValidationError({
                "item_type": "A valid wishlist item type is required."
            })

        if target_map[item_type] is None:
            raise serializers.ValidationError({
                item_type: f"A valid {item_type} ID is required."
            })

        # Clear unrelated relationships.
        for key in target_map:
            if key != item_type:
                attrs[key] = None

        return attrs


class SavedTripSerializer(serializers.ModelSerializer):
    trip_detail = TripSerializer(
        source="trip",
        read_only=True,
    )

    class Meta:
        model = SavedTrip
        fields = (
            "id",
            "trip",
            "trip_detail",
            "folder_name",
            "notes",
            "created_at",
        )
        read_only_fields = ("id", "created_at")
