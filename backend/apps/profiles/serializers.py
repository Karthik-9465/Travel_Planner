from rest_framework import serializers
from .models import TravelPreference, UserProfile


class UserProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    is_email_verified = serializers.BooleanField(source="user.is_email_verified", read_only=True)

    class Meta:
        model = UserProfile
        fields = (
            "email",
            "username",
            "is_email_verified",
            "full_name",
            "phone",
            "country",
            "bio",
            "preferred_currency",
            "avatar_url",
            "onboarding_completed",
            "updated_at",
        )
        read_only_fields = ("updated_at",)

    def validate_preferred_currency(self, value: str) -> str:
        code = value.strip().upper()
        if len(code) != 3 or not code.isalpha():
            raise serializers.ValidationError("Preferred currency must be a 3-letter ISO currency code (e.g. USD).")
        return code


class TravelPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = TravelPreference
        fields = (
            "preferred_destinations",
            "travel_interests",
            "adventure_score",
            "nature_score",
            "historical_score",
            "beach_score",
            "cultural_score",
            "food_score",
            "shopping_score",
            "budget_min",
            "budget_max",
            "currency",
            "preferred_accommodation",
            "preferred_transport",
            "travel_group_type",
            "trip_pace",
            "preferred_duration_days",
            "updated_at",
        )
        read_only_fields = ("updated_at",)

    def validate(self, attrs):
        budget_min = attrs.get("budget_min", getattr(self.instance, "budget_min", 0))
        budget_max = attrs.get("budget_max", getattr(self.instance, "budget_max", 0))
        if budget_min < 0 or budget_max < 0:
            raise serializers.ValidationError("Budget values must be non-negative.")
        if budget_min > budget_max:
            raise serializers.ValidationError({"budget_max": "Maximum daily budget must be greater than or equal to minimum daily budget."})
        return attrs
