from rest_framework import permissions
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import IsAdminStaff
from common.throttling import RecommendationRateThrottle
from .services import HybridRecommendationEngine


def _parse_int_param(raw_val, default: int, name: str, min_val: int, max_val: int) -> int:
    if raw_val is None or raw_val == "":
        return default
    try:
        parsed = int(raw_val)
    except (TypeError, ValueError):
        raise ValidationError({name: f"'{name}' must be a valid integer."})
    return min(max(parsed, min_val), max_val)


class PersonalizedRecommendationsView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [RecommendationRateThrottle]

    def get(self, request):
        limit = _parse_int_param(request.query_params.get("limit"), 8, "limit", 1, 24)
        data = HybridRecommendationEngine.recommend_for_user(request.user, limit=limit, log_results=True)
        return Response(data)


class PublicRecommendationPreviewView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        raw_interests = request.query_params.get("interests", "")
        interests = [s.strip() for s in raw_interests.split(",") if s.strip()]
        raw_budget = request.query_params.get("max_budget")
        max_budget = None
        if raw_budget not in (None, ""):
            try:
                max_budget = float(raw_budget)
            except (TypeError, ValueError):
                raise ValidationError({"max_budget": "'max_budget' must be a valid number."})
        limit = _parse_int_param(request.query_params.get("limit"), 6, "limit", 1, 12)
        return Response(HybridRecommendationEngine.preview_public(interests=interests, max_budget=max_budget, limit=limit))


class RecommendationEvaluationView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, request):
        k = _parse_int_param(request.query_params.get("k"), 5, "k", 1, 20)
        return Response(HybridRecommendationEngine.evaluate_offline_metrics(k=k))
