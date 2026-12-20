from rest_framework import generics, permissions, viewsets
from common.permissions import IsAdminStaff
from .filters import AttractionFilter, DestinationFilter, HotelFilter, RestaurantFilter
from .models import Attraction, Destination, DestinationCategory, Hotel, Restaurant
from .serializers import (
    AttractionSerializer,
    DestinationCategorySerializer,
    DestinationDetailSerializer,
    DestinationListSerializer,
    DestinationWriteSerializer,
    HotelSerializer,
    RestaurantSerializer,
)


class DestinationCategoryListView(generics.ListAPIView):
    queryset = DestinationCategory.objects.all()
    serializer_class = DestinationCategorySerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None


class DestinationViewSet(viewsets.ModelViewSet):
    queryset = Destination.objects.filter(is_active=True).prefetch_related("categories")
    filterset_class = DestinationFilter
    search_fields = ("name", "country", "region", "short_tagline", "description")
    ordering_fields = ("popularity_score", "estimated_daily_budget", "average_rating", "name")
    ordering = ("-popularity_score",)
    lookup_field = "slug"

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsAdminStaff()]

    def get_queryset(self):
        qs = Destination.objects.prefetch_related("categories", "attractions", "hotels", "restaurants")
        if self.request.user.is_authenticated and self.request.user.is_staff:
            return qs
        return qs.filter(is_active=True)

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return DestinationWriteSerializer
        if self.action == "retrieve":
            return DestinationDetailSerializer
        return DestinationListSerializer


class AttractionViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Attraction.objects.select_related("destination").all()
    serializer_class = AttractionSerializer
    permission_classes = [permissions.AllowAny]
    filterset_class = AttractionFilter
    search_fields = ("name", "category", "description", "destination__name")
    ordering_fields = ("rating", "estimated_cost", "name")


class HotelViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Hotel.objects.select_related("destination").all()
    serializer_class = HotelSerializer
    permission_classes = [permissions.AllowAny]
    filterset_class = HotelFilter
    search_fields = ("name", "address", "description", "destination__name")
    ordering_fields = ("rating", "price_per_night", "name")


class RestaurantViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Restaurant.objects.select_related("destination").all()
    serializer_class = RestaurantSerializer
    permission_classes = [permissions.AllowAny]
    filterset_class = RestaurantFilter
    search_fields = ("name", "cuisine_type", "description", "destination__name")
    ordering_fields = ("rating", "average_cost", "name")
