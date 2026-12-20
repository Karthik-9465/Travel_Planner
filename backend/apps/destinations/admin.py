from django.contrib import admin
from .models import Attraction, Destination, DestinationCategory, Hotel, Restaurant


@admin.register(DestinationCategory)
class DestinationCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "icon_name")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Destination)
class DestinationAdmin(admin.ModelAdmin):
    list_display = ("name", "country", "estimated_daily_budget", "currency", "popularity_score", "average_rating", "is_featured", "is_active")
    list_filter = ("country", "is_featured", "is_active", "data_source")
    search_fields = ("name", "country", "region", "description")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Attraction)
class AttractionAdmin(admin.ModelAdmin):
    list_display = ("name", "destination", "category", "estimated_cost", "rating", "source")
    list_filter = ("category", "source")


@admin.register(Hotel)
class HotelAdmin(admin.ModelAdmin):
    list_display = ("name", "destination", "category", "price_per_night", "currency", "rating", "source")
    list_filter = ("category", "source")


@admin.register(Restaurant)
class RestaurantAdmin(admin.ModelAdmin):
    list_display = ("name", "destination", "cuisine_type", "price_level", "average_cost", "rating", "source")
    list_filter = ("price_level", "cuisine_type", "source")
