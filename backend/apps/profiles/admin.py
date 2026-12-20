from django.contrib import admin
from .models import TravelPreference, UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "full_name", "country", "preferred_currency", "onboarding_completed")


@admin.register(TravelPreference)
class TravelPreferenceAdmin(admin.ModelAdmin):
    list_display = ("user", "travel_group_type", "trip_pace", "budget_min", "budget_max", "currency")
