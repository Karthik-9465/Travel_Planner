
from unittest.mock import Mock, patch

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.destinations.models import Destination


User = get_user_model()


@pytest.mark.django_db
def test_phase4_all_six_e2e_journeys_and_negative_security():

    call_command("seed_travel_data")

    kyoto = Destination.objects.get(slug="kyoto")

    # ==================================================
    # JOURNEY 1: Registration, Login, Profile, Dashboard
    # ==================================================

    client = APIClient()

    reg = client.post(
        "/api/v1/auth/register/",
        {
            "email": "j1@example.com",
            "username": "j1user",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
            "full_name": "Journey One",
        },
        format="json",
    )

    assert reg.status_code == 201

    login = client.post(
        "/api/v1/auth/login/",
        {
            "email": "j1@example.com",
            "password": "StrongPassword123!",
        },
        format="json",
    )

    assert login.status_code == 200

    token = login.data["access"]

    client.credentials(
        HTTP_AUTHORIZATION=f"Bearer {token}"
    )

    profile = client.patch(
        "/api/v1/profiles/me/",
        {
            "country": "Japan",
            "preferred_currency": "USD",
        },
        format="json",
    )

    assert profile.status_code == 200

    onboarding = client.post(
        "/api/v1/profiles/onboarding/",
        {
            "travel_interests": ["culture", "food"],
            "cultural_score": 5,
            "food_score": 5,
            "budget_min": 80,
            "budget_max": 250,
        },
        format="json",
    )

    assert onboarding.status_code == 200

    dash = client.get(
        "/api/v1/analytics/dashboard/"
    )

    assert dash.status_code == 200
    assert dash.data["stats"]["onboarding_completed"] is True

    # ==================================================
    # JOURNEY 2: Destinations, Recommendations, Wishlist
    # ==================================================

    catalog = client.get(
        "/api/v1/destinations/catalog/?search=Kyoto"
    )

    assert catalog.data["count"] >= 1

    detail = client.get(
        "/api/v1/destinations/catalog/kyoto/"
    )

    assert detail.status_code == 200

    recs = client.get(
        "/api/v1/recommendations/me/?limit=5"
    )

    assert recs.status_code == 200
    assert len(recs.data["results"]) == 5

    w_add = client.post(
        "/api/v1/wishlist/items/",
        {
            "item_type": "destination",
            "destination": kyoto.id,
        },
        format="json",
    )

    assert w_add.status_code == 201

    w_id = w_add.data["id"]

    wishlist = client.get(
        "/api/v1/wishlist/items/"
    )

    assert wishlist.data["count"] == 1

    delete_wishlist = client.delete(
        f"/api/v1/wishlist/items/{w_id}/"
    )

    assert delete_wishlist.status_code == 204

    assert (
        client.get("/api/v1/wishlist/items/").data["count"]
        == 0
    )

    # ==================================================
    # JOURNEY 3: Trip, Itinerary, Activity CRUD
    # ==================================================

    trip_resp = client.post(
        "/api/v1/trips/",
        {
            "title": "J3 Kyoto",
            "starting_location": "Tokyo",
            "destination": kyoto.id,
            "departure_date": "2027-10-01",
            "return_date": "2027-10-03",
            "travelers_count": 2,
            "travel_type": "couple",
            "total_budget": "1500.00",
            "currency": "USD",
            "travelers": [
                {
                    "name": "Journey One",
                    "age_group": "adult",
                }
            ],
        },
        format="json",
    )

    assert trip_resp.status_code == 201

    trip_id = trip_resp.data["id"]

    itin = client.post(
        f"/api/v1/itineraries/trip/{trip_id}/",
        {},
        format="json",
    )

    assert itin.status_code == 201
    assert len(itin.data["days"]) == 3

    day1_id = itin.data["days"][0]["id"]

    regen = client.post(
        f"/api/v1/itineraries/trip/{trip_id}/days/2/regenerate/",
        {},
        format="json",
    )

    assert regen.status_code == 200

    add_act = client.post(
        "/api/v1/itineraries/activities/",
        {
            "day": day1_id,
            "time_slot": "evening",
            "start_time": "21:00",
            "end_time": "22:00",
            "duration_minutes": 60,
            "title": "Pontocho Stroll",
            "description": "Evening walk",
            "location_name": "Pontocho, Kyoto",
            "estimated_cost": "0.00",
        },
        format="json",
    )

    assert add_act.status_code == 201

    act_id = add_act.data["id"]

    update_act = client.patch(
        f"/api/v1/itineraries/activities/{act_id}/",
        {
            "title": "Pontocho Lantern Walk",
        },
        format="json",
    )

    assert update_act.status_code == 200

    itinerary = client.get(
        f"/api/v1/itineraries/trip/{trip_id}/"
    )

    d1_ids = [
        activity["id"]
        for activity in itinerary.data["days"][0]["activities"]
    ]

    reorder = client.post(
        "/api/v1/itineraries/activities/reorder/",
        {
            "day_id": day1_id,
            "activity_ids": list(reversed(d1_ids)),
        },
        format="json",
    )

    assert reorder.status_code == 200

    # ==================================================
    # JOURNEY 4: Expenses, Budget, Weather, Maps
    # ==================================================

    exp = client.post(
        "/api/v1/budgets/expenses/",
        {
            "trip": trip_id,
            "category": "food",
            "title": "Ramen",
            "amount": "25.00",
            "currency": "USD",
            "expense_date": "2027-10-01",
        },
        format="json",
    )

    assert exp.status_code == 201

    exp_id = exp.data["id"]

    update_exp = client.patch(
        f"/api/v1/budgets/expenses/{exp_id}/",
        {
            "amount": "45.00",
        },
        format="json",
    )

    assert update_exp.status_code == 200

    b_sum = client.get(
        f"/api/v1/budgets/summary/{trip_id}/"
    )

    assert b_sum.status_code == 200
    assert b_sum.data["total_spent"] == 45.0

    weather = client.get(
        "/api/v1/weather/destination/kyoto/"
    )

    assert weather.status_code == 200
    assert weather.data["available"] is False

    markers = client.get(
        "/api/v1/maps/destination/kyoto/markers/"
    )

    assert markers.status_code == 200
    assert len(markers.data["markers"]) > 0

    route = client.get(
        f"/api/v1/maps/trip/{trip_id}/route/"
    )

    assert route.status_code == 200
    assert len(route.data["waypoints"]) > 0

    # ==================================================
    # JOURNEY 5: Reviews, Chatbot, Conversation History
    # ==================================================

    rev = client.post(
        "/api/v1/reviews/items/",
        {
            "destination": kyoto.id,
            "title": "Wonderful culture",
            "comment": "Amazing temples and food.",
            "score": 5,
        },
        format="json",
    )

    assert rev.status_code == 201

    rating = client.post(
        "/api/v1/reviews/rate/",
        {
            "destination": kyoto.id,
            "score": 4,
        },
        format="json",
    )

    assert rating.status_code == 200

    conv = client.post(
        "/api/v1/chatbot/conversations/",
        {
            "trip": trip_id,
            "title": "Kyoto Q&A",
        },
        format="json",
    )

    assert conv.status_code == 201

    conv_id = conv.data["id"]

    # Mock a successful structured AI response.
    with patch(
        "django.conf.settings.LLM_API_KEY",
        "test-llm-key",
    ):

        mock_llm = Mock(status_code=200)

        mock_llm.json.return_value = {
            "choices": [
                {
                    "message": {
                        "content": (
                            '{"reply": "Visit Fushimi Inari early.", '
                            '"budget": null}'
                        )
                    }
                }
            ]
        }

        with patch(
            "apps.chatbot.services.requests.post",
            return_value=mock_llm,
        ):

            msg = client.post(
                f"/api/v1/chatbot/conversations/{conv_id}/messages/",
                {
                    "content": "Best morning spot?",
                },
                format="json",
            )

            assert msg.status_code == 201

    hist = client.get(
        f"/api/v1/chatbot/conversations/{conv_id}/"
    )

    assert hist.status_code == 200
    assert len(hist.data["messages"]) == 2

    # ==================================================
    # JOURNEY 6: Admin Restrictions and Analytics
    # ==================================================

    assert (
        client.get("/api/v1/analytics/admin/overview/").status_code
        == 403
    )

    staff = User.objects.create_user(
        email="j6admin@example.com",
        username="j6admin",
        password="AdminPassword123!",
        is_staff=True,
    )

    staff_client = APIClient()
    staff_client.force_authenticate(user=staff)

    adm = staff_client.get(
        "/api/v1/analytics/admin/overview/"
    )

    assert adm.status_code == 200
    assert adm.data["kpis"]["total_trips"] >= 1

    # ==================================================
    # SECURITY AND NEGATIVE TESTS
    # ==================================================

    other = User.objects.create_user(
        email="attacker@example.com",
        username="attacker",
        password="Password123!",
    )

    other_client = APIClient()
    other_client.force_authenticate(user=other)

    # Cross-user trip isolation
    assert (
        other_client.get(f"/api/v1/trips/{trip_id}/").status_code
        == 404
    )

    # Cross-user budget isolation
    assert (
        other_client.get(
            f"/api/v1/budgets/summary/{trip_id}/"
        ).status_code
        == 403
    )

    # Cross-user chatbot conversation isolation
    assert (
        other_client.get(
            f"/api/v1/chatbot/conversations/{conv_id}/"
        ).status_code
        == 404
    )

    # Sensitive password hash must never be returned
    assert "password" not in reg.data["user"]