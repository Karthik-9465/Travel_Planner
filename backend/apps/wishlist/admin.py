from django.contrib import admin
from .models import SavedTrip, Wishlist


@admin.register(Wishlist)
class WishlistAdmin(admin.ModelAdmin):
    list_display = ("user", "item_type", "destination", "attraction", "hotel", "created_at")


@admin.register(SavedTrip)
class SavedTripAdmin(admin.ModelAdmin):
    list_display = ("user", "trip", "folder_name", "created_at")
