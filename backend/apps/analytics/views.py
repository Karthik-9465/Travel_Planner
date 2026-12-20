from datetime import date, timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.db.models import Avg, Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.budgets.models import Expense
from apps.budgets.services import convert_currency
from apps.destinations.models import Destination
from apps.destinations.serializers import DestinationListSerializer
from apps.recommendations.models import RecommendationLog
from apps.recommendations.services import HybridRecommendationEngine
from apps.reviews.models import DestinationRating, DestinationReview
from apps.reviews.serializers import DestinationReviewSerializer
from apps.trips.models import Trip
from apps.trips.serializers import TripSerializer
from apps.wishlist.models import Wishlist
from common.permissions import IsAdminStaff

User = get_user_model()


class UserDashboardSummaryView(APIView):
    """Authenticated user's personalized dashboard metrics and recent activity."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        today = date.today()
        user_trips = Trip.objects.filter(user=user).select_related("destination", "itinerary")

        upcoming_trips = user_trips.filter(departure_date__gte=today).order_by("departure_date")[:5]
        recent_trips = user_trips.order_by("-created_at")[:5]

        profile = getattr(user, "profile", None)
        preferred_currency = (profile.preferred_currency if profile else "USD") or "USD"

        total_planned_budget = Decimal("0.00")
        for t in user_trips:
            try:
                amt, _ = convert_currency(t.total_budget, t.currency, preferred_currency)
            except ValueError:
                amt = t.total_budget
            total_planned_budget += amt

        total_expenses = Decimal("0.00")
        for e in Expense.objects.filter(user=user, is_estimated=False).only("amount", "currency"):
            try:
                amt, _ = convert_currency(e.amount, e.currency, preferred_currency)
            except ValueError:
                amt = e.amount
            total_expenses += amt

        wishlist_count = Wishlist.objects.filter(user=user).count()
        reviews_count = DestinationReview.objects.filter(user=user).count()

        recommendations = HybridRecommendationEngine.recommend_for_user(user, limit=4, log_results=False)
        saved_dests = (
            Wishlist.objects.filter(user=user, item_type="destination", destination__isnull=False)
            .select_related("destination")[:4]
        )

        recent_activities = []
        for t in recent_trips[:3]:
            recent_activities.append(
                {
                    "type": "trip",
                    "title": f"Planned trip: {t.title}",
                    "subtitle": f"{t.destination.name} ({t.departure_date})",
                    "timestamp": t.created_at,
                }
            )
        for e in Expense.objects.filter(user=user).order_by("-created_at")[:3]:
            recent_activities.append(
                {
                    "type": "expense",
                    "title": f"Logged expense: {e.title}",
                    "subtitle": f"{e.currency} {e.amount} ({e.category})",
                    "timestamp": e.created_at,
                }
            )
        recent_activities.sort(key=lambda x: x["timestamp"], reverse=True)

        return Response(
            {
                "stats": {
                    "total_trips": user_trips.count(),
                    "upcoming_trips_count": user_trips.filter(departure_date__gte=today).count(),
                    "wishlist_count": wishlist_count,
                    "reviews_count": reviews_count,
                    "total_planned_budget": float(total_planned_budget),
                    "total_actual_spent": float(total_expenses),
                    "preferred_currency": preferred_currency,
                    "onboarding_completed": bool(profile and profile.onboarding_completed),
                },
                "upcoming_trips": TripSerializer(upcoming_trips, many=True).data,
                "recent_trips": TripSerializer(recent_trips, many=True).data,
                "saved_destinations": [
                    DestinationListSerializer(w.destination).data for w in saved_dests if w.destination
                ],
                "recommended": recommendations,
                "recent_activities": recent_activities[:6],
            }
        )


class AdminOverviewView(APIView):
    """Staff-only platform analytics, KPIs, and recommendation engine metrics."""

    permission_classes = [IsAdminStaff]

    def get(self, request):
        thirty_days_ago = timezone.now() - timedelta(days=30)
        total_users = User.objects.count()
        active_users = User.objects.filter(is_active=True).count()
        recent_active_users = User.objects.filter(last_login__gte=thirty_days_ago).count()
        total_trips = Trip.objects.count()
        total_destinations = Destination.objects.count()
        total_ratings = DestinationRating.objects.count()
        total_reviews = DestinationReview.objects.count()
        avg_rating = DestinationRating.objects.aggregate(avg=Avg("score"))["avg"] or 0.0

        popular_destinations = (
            Destination.objects.annotate(trip_count=Count("trips"))
            .order_by("-trip_count", "-popularity_score")[:6]
        )

        rec_logs_count = RecommendationLog.objects.count()
        collab_active_logs = RecommendationLog.objects.filter(collaborative_active=True).count()
        offline_eval = HybridRecommendationEngine.evaluate_offline_metrics(k=5)

        recent_trips = Trip.objects.select_related("user", "destination").order_by("-created_at")[:6]
        recent_activity = [
            {
                "id": t.id,
                "type": "trip_created",
                "actor": t.user.email,
                "summary": f"Created '{t.title}' to {t.destination.name}",
                "created_at": t.created_at,
            }
            for t in recent_trips
        ]

        return Response(
            {
                "kpis": {
                    "total_users": total_users,
                    "active_users": active_users,
                    "recent_active_users_30d": recent_active_users,
                    "total_trips": total_trips,
                    "total_destinations": total_destinations,
                    "total_ratings": total_ratings,
                    "total_reviews": total_reviews,
                    "platform_average_rating": round(float(avg_rating), 2),
                },
                "popular_destinations": [
                    {
                        "id": d.id,
                        "name": d.name,
                        "slug": d.slug,
                        "country": d.country,
                        "trip_count": d.trip_count,
                        "average_rating": d.average_rating,
                        "popularity_score": d.popularity_score,
                    }
                    for d in popular_destinations
                ],
                "recommendation_analytics": {
                    "total_recommendations_logged": rec_logs_count,
                    "collaborative_active_share": round((collab_active_logs / rec_logs_count * 100), 1)
                    if rec_logs_count
                    else 0.0,
                    "offline_evaluation": offline_eval,
                },
                "recent_activity": recent_activity,
            }
        )


class AdminUserListView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, request):
        users = User.objects.select_related("profile").annotate(trip_count=Count("trips")).order_by("-created_at")[:100]
        return Response(
            [
                {
                    "id": u.id,
                    "email": u.email,
                    "username": u.username,
                    "full_name": u.profile.full_name if hasattr(u, "profile") else "",
                    "is_active": u.is_active,
                    "is_staff": u.is_staff,
                    "is_email_verified": u.is_email_verified,
                    "trip_count": u.trip_count,
                    "created_at": u.created_at,
                }
                for u in users
            ]
        )


class AdminUserUpdateView(APIView):
    permission_classes = [IsAdminStaff]

    def patch(self, request, user_id):
        target = get_object_or_404(User, pk=user_id)
        bool_field = serializers.BooleanField()
        if "is_active" in request.data:
            new_active = bool_field.to_internal_value(request.data["is_active"])
            if target.id == request.user.id and not new_active:
                return Response({"detail": "You cannot deactivate your own admin account."}, status=status.HTTP_400_BAD_REQUEST)
            target.is_active = new_active
        if "is_staff" in request.data and target.id != request.user.id:
            target.is_staff = bool_field.to_internal_value(request.data["is_staff"])
        target.save(update_fields=["is_active", "is_staff"])
        return Response({"id": target.id, "is_active": target.is_active, "is_staff": target.is_staff})


class AdminReviewModerationListView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, request):
        reviews = DestinationReview.objects.select_related("user", "destination", "rating").order_by("-created_at")[:100]
        return Response(DestinationReviewSerializer(reviews, many=True, context={"request": request}).data)


class AdminReviewModerationDetailView(APIView):
    permission_classes = [IsAdminStaff]

    def patch(self, request, review_id):
        review = get_object_or_404(DestinationReview, pk=review_id)
        bool_field = serializers.BooleanField()
        if "is_approved" in request.data:
            review.is_approved = bool_field.to_internal_value(request.data["is_approved"])
        if "is_flagged" in request.data:
            review.is_flagged = bool_field.to_internal_value(request.data["is_flagged"])
        review.save(update_fields=["is_approved", "is_flagged"])
        return Response(DestinationReviewSerializer(review, context={"request": request}).data)

    def delete(self, request, review_id):
        review = get_object_or_404(DestinationReview, pk=review_id)
        review.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
