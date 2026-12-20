from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import DestinationRatingUpsertView, DestinationReviewViewSet

router = DefaultRouter()
router.register("items", DestinationReviewViewSet, basename="destination-review")

urlpatterns = [
    path("rate/", DestinationRatingUpsertView.as_view(), name="destination-rate"),
    path("", include(router.urls)),
]
