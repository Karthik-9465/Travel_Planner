from django.contrib import admin
from .models import Trip, TripTraveler


@admin.register(Trip)
class TripAdmin(admin.ModelAdmin):
    list_display = ("title", "user", "destination", "departure_date", "return_date", "total_budget", "currency", "status", "is_shared")
    list_filter = ("status", "travel_type", "is_shared")
    search_fields = ("title", "starting_location", "destination__name", "user__email")


@admin.register(TripTraveler)
class TripTravelerAdmin(admin.ModelAdmin):
    list_display = ("name", "trip", "age_group")
