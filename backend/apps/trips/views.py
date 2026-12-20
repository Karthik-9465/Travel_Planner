import uuid
from django.db import transaction
from rest_framework import permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import IsOwnerOrAdmin
from .models import Trip, TripTraveler
from .serializers import SharedTripPublicSerializer, TripSerializer


class TripViewSet(viewsets.ModelViewSet):
    serializer_class = TripSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrAdmin]
    filterset_fields = ("status", "travel_type", "destination")
    search_fields = ("title", "starting_location", "destination__name", "destination__country")
    ordering_fields = ("departure_date", "total_budget", "created_at")

    def get_queryset(self):
        return (
            Trip.objects.filter(user=self.request.user)
            .select_related("destination", "itinerary")
            .prefetch_related("destination__categories", "travelers")
        )

    @transaction.atomic
    def perform_create(self, serializer):
        trip = serializer.save(user=self.request.user)
        if self.request.data.get("auto_generate_itinerary"):
            from apps.itinerary.services import ItineraryGeneratorService

            ItineraryGeneratorService.generate_for_trip(trip)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def duplicate(self, request, pk=None):
        original = self.get_object()
        new_trip = Trip.objects.create(
            user=request.user,
            title=f"{original.title} (Copy)",
            starting_location=original.starting_location,
            destination=original.destination,
            departure_date=original.departure_date,
            return_date=original.return_date,
            travelers_count=original.travelers_count,
            travel_type=original.travel_type,
            total_budget=original.total_budget,
            currency=original.currency,
            interests=list(original.interests or []),
            preferred_transport=original.preferred_transport,
            accommodation_preference=original.accommodation_preference,
            status="planning",
            is_shared=False,
            notes=original.notes,
        )
        for traveler in original.travelers.all():
            TripTraveler.objects.create(
                trip=new_trip,
                name=traveler.name,
                age_group=traveler.age_group,
                email=traveler.email,
                notes=traveler.notes,
            )
        return Response(TripSerializer(new_trip).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="toggle-share")
    def toggle_share(self, request, pk=None):
        trip = self.get_object()
        bool_field = serializers.BooleanField()
        regenerate = bool_field.to_internal_value(request.data.get("regenerate_token", False))
        if "is_shared" in request.data and request.data["is_shared"] is not None:
            trip.is_shared = bool_field.to_internal_value(request.data["is_shared"])
        else:
            trip.is_shared = not trip.is_shared
        if regenerate:
            trip.share_token = uuid.uuid4()
        trip.save(update_fields=["is_shared", "share_token"])
        return Response(
            {
                "id": trip.id,
                "is_shared": trip.is_shared,
                "share_token": str(trip.share_token),
            }
        )


class SharedTripDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, share_token):
        trip = (
            Trip.objects.filter(share_token=share_token, is_shared=True)
            .select_related("destination", "itinerary")
            .prefetch_related("destination__categories", "itinerary__days__activities")
            .first()
        )
        if not trip:
            return Response({"detail": "Shared trip not found or sharing is disabled."}, status=status.HTTP_404_NOT_FOUND)
        return Response(SharedTripPublicSerializer(trip).data)
