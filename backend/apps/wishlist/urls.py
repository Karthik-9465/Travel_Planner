from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import SavedTripViewSet, WishlistViewSet

router = DefaultRouter()
router.register("items", WishlistViewSet, basename="wishlist-item")
router.register("saved-trips", SavedTripViewSet, basename="saved-trip")

urlpatterns = [
    path("", include(router.urls)),
]
