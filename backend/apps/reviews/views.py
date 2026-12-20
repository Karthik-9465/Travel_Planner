
from django.db import transaction
from rest_framework import permissions, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from drf_spectacular.utils import extend_schema

from common.permissions import IsOwnerOrAdmin
from .models import DestinationRating, DestinationReview
from .serializers import (
    DestinationRatingSerializer,
    DestinationReviewSerializer,
    refresh_destination_rating_stats,
)


class DestinationRatingUpsertView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        request=DestinationRatingSerializer,
        responses={
            200: DestinationRatingSerializer,
            201: DestinationRatingSerializer,
        },
    )
    def post(self, request):
        serializer = DestinationRatingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        dest = serializer.validated_data["destination"]
        score = serializer.validated_data["score"]

        rating, created = DestinationRating.objects.update_or_create(
            user=request.user,
            destination=dest,
            defaults={"score": score},
        )

        refresh_destination_rating_stats(dest)

        return Response(
            DestinationRatingSerializer(rating).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class DestinationReviewViewSet(viewsets.ModelViewSet):
    serializer_class = DestinationReviewSerializer
    filterset_fields = ("destination",)
    ordering = ("-created_at",)

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]

        if self.action in ("update", "partial_update", "destroy"):
            return [
                permissions.IsAuthenticated(),
                IsOwnerOrAdmin(),
            ]

        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        qs = DestinationReview.objects.select_related(
            "user",
            "user__profile",
            "destination",
            "rating",
        )

        if self.request.user.is_authenticated and self.request.user.is_staff:
            return qs

        if self.request.user.is_authenticated:
            return qs.filter(is_approved=True) | qs.filter(
                user=self.request.user
            )

        return qs.filter(is_approved=True)

    def perform_create(self, serializer):
        dest = serializer.validated_data["destination"]

        if DestinationReview.objects.filter(
            user=self.request.user,
            destination=dest,
        ).exists():
            raise ValidationError({
                "destination": (
                    "You have already reviewed this destination. "
                    "Edit your existing review instead."
                )
            })

        score = serializer.validated_data.pop("score", None)
        rating_obj = None

        if score is not None:
            rating_obj, _ = DestinationRating.objects.update_or_create(
                user=self.request.user,
                destination=dest,
                defaults={"score": score},
            )

            refresh_destination_rating_stats(dest)

        serializer.save(
            user=self.request.user,
            rating=rating_obj,
        )

    @transaction.atomic
    def perform_update(self, serializer):
        new_dest = serializer.validated_data.get("destination", serializer.instance.destination)
        if (
            new_dest.id != serializer.instance.destination_id
            and DestinationReview.objects.filter(user=serializer.instance.user, destination=new_dest)
            .exclude(pk=serializer.instance.pk)
            .exists()
        ):
            raise ValidationError({"destination": "You already have a review for the target destination."})

        score = serializer.validated_data.pop("score", None)
        instance = serializer.save()

        if score is not None:
            rating_obj, _ = DestinationRating.objects.update_or_create(
                user=instance.user,
                destination=instance.destination,
                defaults={"score": score},
            )
            if instance.rating_id != rating_obj.id:
                instance.rating = rating_obj
                instance.save(update_fields=["rating"])
            refresh_destination_rating_stats(instance.destination)

        instance.refresh_from_db()

    @transaction.atomic
    def perform_destroy(self, instance):
        dest = instance.destination

        if instance.rating:
            instance.rating.delete()

        instance.delete()

        refresh_destination_rating_stats(dest)
