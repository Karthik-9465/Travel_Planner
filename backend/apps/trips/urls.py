from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import SharedTripDetailView, TripViewSet

router = DefaultRouter()
router.register("", TripViewSet, basename="trip")

urlpatterns = [
    path("shared/<uuid:share_token>/", SharedTripDetailView.as_view(), name="trip-shared"),
    path("", include(router.urls)),
]
