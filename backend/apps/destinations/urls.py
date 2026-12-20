from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    AttractionViewSet,
    DestinationCategoryListView,
    DestinationViewSet,
    HotelViewSet,
    RestaurantViewSet,
)

router = DefaultRouter()
router.register("catalog", DestinationViewSet, basename="destination")
router.register("attractions", AttractionViewSet, basename="attraction")
router.register("hotels", HotelViewSet, basename="hotel")
router.register("restaurants", RestaurantViewSet, basename="restaurant")

urlpatterns = [
    path("categories/", DestinationCategoryListView.as_view(), name="destination-categories"),
    path("", include(router.urls)),
]
