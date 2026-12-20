import time
import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.destinations.models import Destination

User = get_user_model()


@pytest.mark.django_db
def test_trip_crud_ownership_sharing_itinerary_and_budget():
    call_command("seed_travel_data")
    owner = User.objects.create_user(email="owner@example.com", username="owner", password="Password123!")
    other = User.objects.create_user(email="other@example.com", username="other", password="Password123!")
    kyoto = Destination.objects.get(slug="kyoto")

    client = APIClient()
    client.force_authenticate(user=owner)

    # Invalid dates rejected
    bad_trip = client.post(
        "/api/v1/trips/",
        {
            "title": "Bad Dates",
            "starting_location": "San Francisco",
            "destination": kyoto.id,
            "departure_date": "2027-04-10",
            "return_date": "2027-04-05",
            "travelers_count": 2,
            "total_budget": "2000.00",
        },
        format="json",
    )
    assert bad_trip.status_code == 400

    # Valid trip creation
    create_resp = client.post(
        "/api/v1/trips/",
        {
            "title": "Spring in Kyoto",
            "starting_location": "San Francisco",
            "destination": kyoto.id,
            "departure_date": "2027-04-01",
            "return_date": "2027-04-04",
            "travelers_count": 2,
            "travel_type": "couple",
            "total_budget": "1500.00",
            "currency": "USD",
            "interests": ["culture", "food"],
        },
        format="json",
    )
    assert create_resp.status_code == 201
    trip_id = create_resp.data["id"]
    share_token = create_resp.data["share_token"]

    # Ownership check: another user cannot access private trip
    other_client = APIClient()
    other_client.force_authenticate(user=other)
    assert other_client.get(f"/api/v1/trips/{trip_id}/").status_code == 404
    assert other_client.get(f"/api/v1/itineraries/trip/{trip_id}/").status_code == 403
    assert other_client.get(f"/api/v1/budgets/summary/{trip_id}/").status_code == 403

    # Shared endpoint blocked before sharing enabled
    anon = APIClient()
    assert anon.get(f"/api/v1/trips/shared/{share_token}/").status_code == 404

    # Generate itinerary (< 5s)
    t0 = time.perf_counter()
    itin_resp = client.post(f"/api/v1/itineraries/trip/{trip_id}/", {}, format="json")
    assert itin_resp.status_code == 201
    assert time.perf_counter() - t0 < 5.0
    assert len(itin_resp.data["days"]) == 4

    # Enable sharing & verify public read-only view
    share_resp = client.post(f"/api/v1/trips/{trip_id}/toggle-share/", {"is_shared": True}, format="json")
    assert share_resp.status_code == 200
    public_view = anon.get(f"/api/v1/trips/shared/{share_token}/")
    assert public_view.status_code == 200
    assert public_view.data["title"] == "Spring in Kyoto"
    assert "user" not in public_view.data

    # Regenerate Day 2
    regen = client.post(f"/api/v1/itineraries/trip/{trip_id}/days/2/regenerate/", {}, format="json")
    assert regen.status_code == 200
    assert regen.data["day_number"] == 2

    # Add custom activity & reorder
    day1_id = itin_resp.data["days"][0]["id"]
    add_act = client.post(
        "/api/v1/itineraries/activities/",
        {
            "day": day1_id,
            "time_slot": "evening",
            "start_time": "21:15",
            "end_time": "22:00",
            "duration_minutes": 45,
            "title": "Kamo River Evening Stroll",
            "description": "Walk along Pontocho alley and Kamo River.",
            "category": "Leisure",
            "location_name": "Kamo River, Kyoto",
            "estimated_cost": "0.00",
        },
        format="json",
    )
    assert add_act.status_code == 201

    # Budget expenses & alert check
    exp1 = client.post(
        "/api/v1/budgets/expenses/",
        {
            "trip": trip_id,
            "category": "accommodation",
            "title": "Ryokan Booking",
            "amount": "1300.00",
            "currency": "USD",
            "expense_date": "2027-04-01",
            "is_estimated": False,
        },
        format="json",
    )
    assert exp1.status_code == 201

    summary = client.get(f"/api/v1/budgets/summary/{trip_id}/")
    assert summary.status_code == 200
    assert summary.data["total_spent"] == 1300.0
    assert summary.data["remaining_amount"] == 200.0
    assert summary.data["cost_per_person"] == 650.0
    assert any(a["level"] == "warning" for a in summary.data["alerts"])

    # Duplicate trip
    dup = client.post(f"/api/v1/trips/{trip_id}/duplicate/", {}, format="json")
    assert dup.status_code == 201
    assert dup.data["title"] == "Spring in Kyoto (Copy)"
