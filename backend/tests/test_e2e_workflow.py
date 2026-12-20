import pytest
from django.core.management import call_command
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_full_end_to_end_user_journey_and_openapi_schema():
    call_command("seed_travel_data")
    client = APIClient()

    # 1. OpenAPI schema endpoint generates cleanly
    schema_resp = client.get("/api/v1/schema/")
    assert schema_resp.status_code == 200

    # 2. Register
    reg = client.post(
        "/api/v1/auth/register/",
        {
            "email": "e2e@example.com",
            "username": "e2e_traveler",
            "password": "StrongE2EPassword123!",
            "confirm_password": "StrongE2EPassword123!",
            "full_name": "E2E Traveler",
        },
        format="json",
    )
    assert reg.status_code == 201
    access = reg.data["access"]
    refresh = reg.data["refresh"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

    # 3. Onboarding preferences
    onb = client.post(
        "/api/v1/profiles/onboarding/",
        {
            "travel_interests": ["culture", "food", "history"],
            "cultural_score": 5,
            "food_score": 5,
            "historical_score": 5,
            "budget_min": 100,
            "budget_max": 220,
            "currency": "USD",
            "travel_group_type": "couple",
            "trip_pace": "balanced",
            "preferred_duration_days": 4,
        },
        format="json",
    )
    assert onb.status_code == 200
    assert onb.data["profile"]["onboarding_completed"] is True

    # 4. Destination discovery
    dest_list = client.get("/api/v1/destinations/catalog/?search=Kyoto")
    assert dest_list.status_code == 200
    assert dest_list.data["count"] >= 1
    kyoto_id = dest_list.data["results"][0]["id"]

    # 5. Personalized recommendations
    recs = client.get("/api/v1/recommendations/me/?limit=5")
    assert recs.status_code == 200
    assert len(recs.data["results"]) == 5

    # 6. Trip creation with auto itinerary generation
    trip = client.post(
        "/api/v1/trips/",
        {
            "title": "E2E Kyoto Plan",
            "starting_location": "Seattle",
            "destination": kyoto_id,
            "departure_date": "2027-05-01",
            "return_date": "2027-05-03",
            "travelers_count": 2,
            "travel_type": "couple",
            "total_budget": "1200.00",
            "currency": "USD",
            "auto_generate_itinerary": True,
        },
        format="json",
    )
    assert trip.status_code == 201
    trip_id = trip.data["id"]

    # 7. Itinerary exists & budget summary computes
    itin = client.get(f"/api/v1/itineraries/trip/{trip_id}/")
    assert itin.status_code == 200
    assert len(itin.data["days"]) == 3

    exp = client.post(
        "/api/v1/budgets/expenses/",
        {
            "trip": trip_id,
            "category": "food",
            "title": "Kaiseki Dinner",
            "amount": "150.00",
            "currency": "USD",
            "expense_date": "2027-05-01",
        },
        format="json",
    )
    assert exp.status_code == 201
    budget = client.get(f"/api/v1/budgets/summary/{trip_id}/")
    assert budget.status_code == 200
    assert budget.data["total_spent"] == 150.0

    # 8. Wishlist + Dashboard
    wish = client.post("/api/v1/wishlist/items/", {"item_type": "destination", "destination": kyoto_id}, format="json")
    assert wish.status_code == 201
    dash = client.get("/api/v1/analytics/dashboard/")
    assert dash.status_code == 200
    assert dash.data["stats"]["total_trips"] == 1

    # 9. Chatbot honest status check
    c_status = client.get("/api/v1/chatbot/status/")
    assert c_status.status_code == 200
    assert c_status.data["configured"] is False

    # 10. Logout
    logout = client.post("/api/v1/auth/logout/", {"refresh": refresh}, format="json")
    assert logout.status_code == 200
