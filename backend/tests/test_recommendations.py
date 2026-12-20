import time
import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.destinations.models import Destination
from apps.profiles.models import TravelPreference
from apps.recommendations.services import HybridRecommendationEngine
from apps.reviews.models import DestinationRating

User = get_user_model()


@pytest.mark.django_db
def test_hybrid_recommendation_cold_start_and_collaborative_activation():
    call_command("seed_travel_data")
    user = User.objects.create_user(email="recuser@example.com", username="recuser", password="Password123!")
    TravelPreference.objects.create(
        user=user,
        travel_interests=["mountains", "hiking", "lakes"],
        adventure_score=5,
        nature_score=5,
        beach_score=1,
        historical_score=1,
        budget_min=150,
        budget_max=300,
    )

    client = APIClient()
    client.force_authenticate(user=user)

    t0 = time.perf_counter()
    cold_resp = client.get("/api/v1/recommendations/me/?limit=6")
    elapsed = time.perf_counter() - t0
    assert cold_resp.status_code == 200
    assert elapsed < 3.0
    assert cold_resp.data["collaborative_active"] is False
    assert len(cold_resp.data["results"]) == 6
    top_slugs = [item["destination"]["slug"] for item in cold_resp.data["results"][:3]]
    assert any(slug in top_slugs for slug in ("interlaken-jungfrau", "banff", "queenstown"))

    # Add user ratings overlapping with peer alpine raters -> activates collaborative filtering
    banff = Destination.objects.get(slug="banff")
    queenstown = Destination.objects.get(slug="queenstown")
    DestinationRating.objects.create(user=user, destination=banff, score=5)
    DestinationRating.objects.create(user=user, destination=queenstown, score=5)

    cf_resp = client.get("/api/v1/recommendations/me/?limit=6")
    assert cf_resp.status_code == 200
    assert cf_resp.data["collaborative_active"] is True
    assert cf_resp.data["results"][0]["explanation"]


@pytest.mark.django_db
def test_public_preview_and_offline_evaluation_metrics():
    call_command("seed_travel_data")
    client = APIClient()
    preview = client.get("/api/v1/recommendations/preview/?interests=beaches,snorkeling&limit=4")
    assert preview.status_code == 200
    assert len(preview.data["results"]) == 4

    metrics = HybridRecommendationEngine.evaluate_offline_metrics(k=5)
    assert metrics["status"] == "evaluated"
    assert metrics["evaluated_users"] >= 4
    assert 0.0 <= metrics["precision_at_k"] <= 1.0
    assert 0.0 <= metrics["recall_at_k"] <= 1.0
    assert 0.0 <= metrics["ndcg_at_k"] <= 1.0
