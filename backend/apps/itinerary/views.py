from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.trips.models import Trip
from .models import Itinerary, ItineraryActivity, ItineraryDay
from .serializers import ItineraryActivitySerializer, ItineraryDaySerializer, ItinerarySerializer
from .services import ItineraryGeneratorService


class TripItineraryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_owned_trip(self, request, trip_id) -> Trip:
        trip = get_object_or_404(Trip, pk=trip_id)
        if trip.user_id != request.user.id and not request.user.is_staff:
            raise PermissionDenied("You do not have permission to access this trip's itinerary.")
        return trip

    def get(self, request, trip_id):
        trip = self._get_owned_trip(request, trip_id)
        if not hasattr(trip, "itinerary"):
            return Response({"detail": "Itinerary has not been generated yet.", "itinerary": None}, status=status.HTTP_200_OK)
        itinerary = Itinerary.objects.prefetch_related("days__activities").get(pk=trip.itinerary.pk)
        return Response(ItinerarySerializer(itinerary).data)

    def post(self, request, trip_id):
        trip = self._get_owned_trip(request, trip_id)
        itinerary = ItineraryGeneratorService.generate_for_trip(trip, regenerate_existing=True)
        itinerary = Itinerary.objects.prefetch_related("days__activities").get(pk=itinerary.pk)
        return Response(ItinerarySerializer(itinerary).data, status=status.HTTP_201_CREATED)


class RegenerateDayView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, trip_id, day_number):
        trip = get_object_or_404(Trip, pk=trip_id)
        if trip.user_id != request.user.id and not request.user.is_staff:
            raise PermissionDenied("You do not have permission to modify this itinerary.")
        itinerary = getattr(trip, "itinerary", None)
        if not itinerary:
            itinerary = ItineraryGeneratorService.generate_for_trip(trip, regenerate_existing=False)
        if day_number < 1 or day_number > trip.duration_days:
            return Response({"detail": "Invalid day number for this trip."}, status=status.HTTP_400_BAD_REQUEST)
        day = ItineraryGeneratorService.regenerate_day(itinerary, day_number)
        return Response(ItineraryDaySerializer(day).data)


class ItineraryActivityViewSet(viewsets.ModelViewSet):
    serializer_class = ItineraryActivitySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = ItineraryActivity.objects.select_related("day__itinerary__trip")
        if self.request.user.is_staff:
            return qs
        return qs.filter(day__itinerary__trip__user=self.request.user)

    def perform_create(self, serializer):
        day = serializer.validated_data["day"]
        if day.itinerary.trip.user_id != self.request.user.id and not self.request.user.is_staff:
            raise PermissionDenied("You cannot add activities to another user's itinerary.")
        serializer.save(currency=day.itinerary.trip.currency)

    def perform_update(self, serializer):
        day = serializer.validated_data.get("day", serializer.instance.day)
        if day.itinerary.trip.user_id != self.request.user.id and not self.request.user.is_staff:
            raise PermissionDenied("You cannot move activities onto another user's itinerary.")
        serializer.save()

    @action(detail=False, methods=["post"])
    def reorder(self, request):
        day_id = request.data.get("day_id")
        ordered_ids = request.data.get("activity_ids", [])
        if day_id is None or isinstance(day_id, bool):
            raise ValidationError({"day_id": "A valid integer day_id is required."})
        try:
            parsed_day_id = int(day_id)
        except (TypeError, ValueError):
            raise ValidationError({"day_id": "day_id must be a valid integer."})
        if not isinstance(ordered_ids, list):
            raise ValidationError({"activity_ids": "activity_ids must be a list of activity IDs."})

        day = get_object_or_404(ItineraryDay, pk=parsed_day_id)
        if day.itinerary.trip.user_id != request.user.id and not request.user.is_staff:
            raise PermissionDenied("You cannot reorder another user's itinerary.")
        with transaction.atomic():
            for idx, act_id in enumerate(ordered_ids):
                try:
                    parsed_act_id = int(act_id)
                except (TypeError, ValueError):
                    raise ValidationError({"activity_ids": "All activity_ids must be valid integers."})
                ItineraryActivity.objects.filter(id=parsed_act_id, day=day).update(order_index=idx)
        day.refresh_from_db()
        return Response(ItineraryDaySerializer(day).data)
