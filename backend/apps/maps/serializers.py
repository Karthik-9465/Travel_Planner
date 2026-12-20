from rest_framework import serializers


class WaypointInputSerializer(serializers.Serializer):
    latitude = serializers.FloatField(min_value=-90.0, max_value=90.0)
    longitude = serializers.FloatField(min_value=-180.0, max_value=180.0)


class DirectionsRequestSerializer(serializers.Serializer):
    coordinates = WaypointInputSerializer(many=True, min_length=2, max_length=25)
    profile = serializers.ChoiceField(
        choices=[
            "driving",
            "two_wheeler",
            "walking",
            "cycling",
            "auto",
            "driving-car",
            "foot-walking",
            "cycling-regular",
        ],
        default="driving",
        required=False,
    )
    alternatives = serializers.BooleanField(default=False, required=False)


class MapLoadTrackSerializer(serializers.Serializer):
    destination_slug = serializers.SlugField(required=False, allow_blank=True, max_length=170)
