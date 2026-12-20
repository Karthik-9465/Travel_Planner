from django.shortcuts import get_object_or_404
from rest_framework import permissions, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.trips.models import Trip
from common.permissions import IsOwnerOrAdmin
from .models import Expense
from .serializers import ExpenseSerializer
from .services import compute_trip_budget_summary


class ExpenseViewSet(viewsets.ModelViewSet):
    serializer_class = ExpenseSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrAdmin]
    filterset_fields = ("trip", "category", "is_estimated")
    search_fields = ("title", "notes")
    ordering_fields = ("expense_date", "amount", "created_at")

    def get_queryset(self):
        return Expense.objects.filter(user=self.request.user).select_related("trip")

    def perform_create(self, serializer):
        trip = serializer.validated_data["trip"]
        if trip.user_id != self.request.user.id and not self.request.user.is_staff:
            raise PermissionDenied("You cannot log expenses on another user's trip.")
        serializer.save(user=self.request.user)

    def perform_update(self, serializer):
        trip = serializer.validated_data.get("trip", serializer.instance.trip)
        if trip.user_id != self.request.user.id and not self.request.user.is_staff:
            raise PermissionDenied("You cannot assign expenses to another user's trip.")
        serializer.save()


class TripBudgetSummaryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, trip_id):
        trip = get_object_or_404(Trip, pk=trip_id)
        if trip.user_id != request.user.id and not request.user.is_staff:
            raise PermissionDenied("You do not have permission to view this trip's budget.")
        return Response(compute_trip_budget_summary(trip))
