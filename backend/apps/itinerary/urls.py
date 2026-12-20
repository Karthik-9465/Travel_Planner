from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import ItineraryActivityViewSet, RegenerateDayView, TripItineraryView

router = DefaultRouter()
router.register("activities", ItineraryActivityViewSet, basename="itinerary-activity")

urlpatterns = [
    path("trip/<int:trip_id>/", TripItineraryView.as_view(), name="trip-itinerary"),
    path("trip/<int:trip_id>/days/<int:day_number>/regenerate/", RegenerateDayView.as_view(), name="trip-itinerary-regenerate-day"),
    path("", include(router.urls)),
]
