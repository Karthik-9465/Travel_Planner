"""Regression tests for the 25 curated Indian destinations seed command and catalog APIs."""
import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.destinations.models import Attraction, Destination


@pytest.mark.django_db
def test_seed_indian_destinations_idempotent_preserves_munnar_and_filters():
    # Pre-create Munnar with custom attraction to verify preservation
    munnar = Destination.objects.create(
        name="Munnar",
        slug="munnar",
        country="India",
        region="Kerala",
        short_tagline="Existing Munnar tagline",
        description="Existing Munnar record.",
        image_url="https://example.com/existing-munnar.jpg",
        latitude=10.0889,
        longitude=77.0595,
        estimated_daily_budget=75,
        currency="USD",
    )
    Attraction.objects.create(
        destination=munnar,
        name="Eravikulam National Park",
        category="Sightseeing",
        description="Existing attraction",
        latitude=10.1977,
        longitude=77.0558,
        estimated_cost=10,
        currency="USD",
    )
    original_id = munnar.id

    call_command("seed_indian_destinations")
    call_command("seed_indian_destinations")

    assert Destination.objects.count() == 25
    slugs = list(Destination.objects.values_list("slug", flat=True))
    assert len(slugs) == len(set(slugs))

    # Munnar preserved untouched with its existing attraction
    preserved = Destination.objects.get(slug="munnar")
    assert preserved.id == original_id
    assert preserved.short_tagline == "Existing Munnar tagline"
    assert preserved.attractions.count() == 1

    # No fabricated ratings on newly seeded destinations
    hyderabad = Destination.objects.get(slug="hyderabad")
    assert hyderabad.average_rating == 0.0
    assert hyderabad.rating_count == 0

    client = APIClient()
    all_resp = client.get("/api/v1/destinations/catalog/?page_size=50")
    assert all_resp.status_code == 200
    assert all_resp.data["count"] == 25
    assert len(all_resp.data["results"]) == 25

    # Filters
    r_search = client.get("/api/v1/destinations/catalog/?search=hyderabad")
    assert r_search.status_code == 200
    assert any(d["slug"] == "hyderabad" for d in r_search.data["results"])

    r_region = client.get("/api/v1/destinations/catalog/?location=Rajasthan")
    assert r_region.status_code == 200
    assert {d["slug"] for d in r_region.data["results"]} == {"jaipur", "udaipur", "jaisalmer"}

    r_cat = client.get("/api/v1/destinations/catalog/?category=beaches-islands")
    assert r_cat.status_code == 200
    assert "goa" in {d["slug"] for d in r_cat.data["results"]}

    r_budget = client.get("/api/v1/destinations/catalog/?max_budget=3000")
    assert r_budget.status_code == 200
    assert all(float(d["estimated_daily_budget"]) <= 3000 for d in r_budget.data["results"])

    # Detail pages return distinct coordinates
    d_munnar = client.get("/api/v1/destinations/catalog/munnar/")
    d_hyd = client.get("/api/v1/destinations/catalog/hyderabad/")
    assert d_munnar.status_code == 200
    assert d_hyd.status_code == 200
    assert float(d_munnar.data["latitude"]) != float(d_hyd.data["latitude"])
