from rest_framework import permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from common.permissions import IsOwnerOrAdmin
from .models import SavedTrip, Wishlist
from .serializers import SavedTripSerializer, WishlistSerializer


class WishlistViewSet(viewsets.ModelViewSet):
    serializer_class = WishlistSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrAdmin]
    filterset_fields = ("item_type",)

    def get_queryset(self):
        return Wishlist.objects.filter(user=self.request.user).select_related(
            "destination", "attraction", "attraction__destination", "hotel", "hotel__destination"
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item_type = serializer.validated_data["item_type"]
        lookup = {"user": request.user, item_type: serializer.validated_data[item_type]}
        existing = Wishlist.objects.filter(**lookup).first()
        if existing:
            return Response(WishlistSerializer(existing).data, status=status.HTTP_200_OK)
        item = serializer.save(user=request.user)
        return Response(WishlistSerializer(item).data, status=status.HTTP_201_CREATED)

    def perform_update(self, serializer):
        item_type = serializer.validated_data.get("item_type", serializer.instance.item_type)
        target = serializer.validated_data.get(item_type, getattr(serializer.instance, item_type))
        if (
            target is not None
            and Wishlist.objects.filter(user=serializer.instance.user, **{item_type: target})
            .exclude(pk=serializer.instance.pk)
            .exists()
        ):
            raise ValidationError({item_type: f"This {item_type} is already in your wishlist."})
        serializer.save()


class SavedTripViewSet(viewsets.ModelViewSet):
    serializer_class = SavedTripSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrAdmin]
    filterset_fields = ("folder_name",)

    def get_queryset(self):
        return SavedTrip.objects.filter(user=self.request.user).select_related("trip", "trip__destination")

    def perform_create(self, serializer):
        trip = serializer.validated_data["trip"]
        if trip.user_id != self.request.user.id and not trip.is_shared:
            raise PermissionDenied("You can only save your own trips or publicly shared trips.")
        saved, created = SavedTrip.objects.get_or_create(
            user=self.request.user,
            trip=trip,
            defaults={
                "folder_name": serializer.validated_data.get("folder_name", "General"),
                "notes": serializer.validated_data.get("notes", ""),
            },
        )
        if not created:
            saved.folder_name = serializer.validated_data.get("folder_name", saved.folder_name)
            saved.notes = serializer.validated_data.get("notes", saved.notes)
            saved.save(update_fields=["folder_name", "notes"])
        serializer.instance = saved

    def perform_update(self, serializer):
        trip = serializer.validated_data.get("trip", serializer.instance.trip)
        if trip.user_id != self.request.user.id and not trip.is_shared and not self.request.user.is_staff:
            raise PermissionDenied("You can only save your own trips or publicly shared trips.")
        if (
            SavedTrip.objects.filter(user=serializer.instance.user, trip=trip)
            .exclude(pk=serializer.instance.pk)
            .exists()
        ):
            raise ValidationError({"trip": "This trip is already saved."})
        serializer.save()
