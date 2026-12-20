from django.urls import path
from .views import (
    PersonalizedRecommendationsView,
    PublicRecommendationPreviewView,
    RecommendationEvaluationView,
)

urlpatterns = [
    path("me/", PersonalizedRecommendationsView.as_view(), name="recommendations-me"),
    path("preview/", PublicRecommendationPreviewView.as_view(), name="recommendations-preview"),
    path("evaluate/", RecommendationEvaluationView.as_view(), name="recommendations-evaluate"),
]
