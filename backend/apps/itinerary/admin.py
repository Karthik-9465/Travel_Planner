from django.contrib import admin
from .models import Itinerary, ItineraryActivity, ItineraryDay


@admin.register(Itinerary)
class ItineraryAdmin(admin.ModelAdmin):
    list_display = ("title", "trip", "generation_mode", "updated_at")


@admin.register(ItineraryDay)
class ItineraryDayAdmin(admin.ModelAdmin):
    list_display = ("itinerary", "day_number", "date", "title")


@admin.register(ItineraryActivity)
class ItineraryActivityAdmin(admin.ModelAdmin):
    list_display = ("title", "day", "time_slot", "start_time", "estimated_cost", "is_estimate")
