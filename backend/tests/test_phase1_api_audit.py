from datetime import date
from decimal import Decimal
from unittest.mock import Mock, patch

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.destinations.models import Destination
from apps.itinerary.models import Itinerary, ItineraryActivity
from apps.reviews.models import DestinationRating
from apps.trips.models import Trip
from apps.wishlist.models import SavedTrip, Wishlist

User = get_user_model()


@pytest.mark.django_db
def test_phase1_step2_auth_edge_cases():
    client = APIClient()

    # Unauthorized request
    assert client.get("/api/v1/auth/me/").status_code == 401

    # Missing fields
    missing = client.post("/api/v1/auth/register/", {"email": "only@example.com"}, format="json")
    assert missing.status_code == 400

    # Valid registration
    reg = client.post(
        "/api/v1/auth/register/",
        {
            "email": "p1auth@example.com",
            "username": "p1auth",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
            "full_name": "Phase One",
        },
        format="json",
    )
    assert reg.status_code == 201
    access = reg.data["access"]
    refresh = reg.data["refresh"]

    # Duplicate registration
    dup = client.post(
        "/api/v1/auth/register/",
        {
            "email": "p1auth@example.com",
            "username": "p1auth2",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
        },
        format="json",
    )
    assert dup.status_code == 400

    # Invalid login
    bad_login = client.post(
        "/api/v1/auth/login/",
        {"email": "p1auth@example.com", "password": "WrongPassword!"},
        format="json",
    )
    assert bad_login.status_code == 401

    # Invalid/expired token
    client.credentials(HTTP_AUTHORIZATION="Bearer invalid.token.value")
    assert client.get("/api/v1/auth/me/").status_code == 401

    # Valid token + profile + refresh + logout
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    me = client.get("/api/v1/auth/me/")
    assert me.status_code == 200
    assert me.data["email"] == "p1auth@example.com"

    ref = client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
    assert ref.status_code == 200
    new_refresh = ref.data["refresh"]

    logout = client.post("/api/v1/auth/logout/", {"refresh": new_refresh}, format="json")
    assert logout.status_code == 200


@pytest.mark.django_db
def test_phase1_step3_profile_and_onboarding():
    user = User.objects.create_user(email="prof@example.com", username="profuser", password="Password123!")
    client = APIClient()
    client.force_authenticate(user=user)

    assert client.get("/api/v1/profiles/me/").status_code == 200
    patch_prof = client.patch("/api/v1/profiles/me/", {"full_name": "Prof Updated", "country": "India"}, format="json")
    assert patch_prof.status_code == 200
    assert patch_prof.data["full_name"] == "Prof Updated"

    # Preferences GET, PUT, PATCH, invalid min>max
    assert client.get("/api/v1/profiles/preferences/").status_code == 200
    bad_pref = client.patch("/api/v1/profiles/preferences/", {"budget_min": 500, "budget_max": 100}, format="json")
    assert bad_pref.status_code == 400

    put_pref = client.put(
        "/api/v1/profiles/preferences/",
        {
            "preferred_destinations": ["Kyoto"],
            "travel_interests": ["culture"],
            "adventure_score": 4,
            "nature_score": 4,
            "historical_score": 5,
            "beach_score": 2,
            "cultural_score": 5,
            "food_score": 5,
            "shopping_score": 3,
            "budget_min": "80.00",
            "budget_max": "250.00",
            "currency": "USD",
            "preferred_accommodation": "boutique",
            "preferred_transport": "train",
            "travel_group_type": "couple",
            "trip_pace": "balanced",
            "preferred_duration_days": 5,
        },
        format="json",
    )
    assert put_pref.status_code == 200
    assert put_pref.data["preferred_accommodation"] == "boutique"

    # Invalid preferred_currency (> 3 chars) in onboarding should return 400 cleanly
    bad_onb = client.post("/api/v1/profiles/onboarding/", {"preferred_currency": "INVALID_CURR"}, format="json")
    assert bad_onb.status_code == 400


@pytest.mark.django_db
def test_phase1_step4_destinations_and_step5_recommendations():
    call_command("seed_travel_data")
    client = APIClient()

    assert client.get("/api/v1/destinations/categories/").status_code == 200
    catalog = client.get("/api/v1/destinations/catalog/?search=Kyoto&max_budget=250")
    assert catalog.status_code == 200
    assert catalog.data["count"] >= 1

    assert client.get("/api/v1/destinations/catalog/kyoto/").status_code == 200
    assert client.get("/api/v1/destinations/catalog/nonexistent-slug/").status_code == 404
    assert client.get("/api/v1/destinations/attractions/").status_code == 200
    assert client.get("/api/v1/destinations/hotels/").status_code == 200
    assert client.get("/api/v1/destinations/restaurants/").status_code == 200
    assert client.get("/api/v1/destinations/attractions/999999/").status_code == 404
    assert client.get("/api/v1/destinations/hotels/999999/").status_code == 404

    # Recommendations invalid query params should return 400 (not 500 ValueError)
    user = User.objects.create_user(email="recp1@example.com", username="recp1", password="Password123!")
    client.force_authenticate(user=user)
    bad_limit = client.get("/api/v1/recommendations/me/?limit=abc")
    assert bad_limit.status_code == 400
    bad_preview = client.get("/api/v1/recommendations/preview/?max_budget=abc")
    assert bad_preview.status_code == 400

    # Stop-word-only query should not crash TfidfVectorizer
    stop_preview = client.get("/api/v1/recommendations/preview/?interests=the,and,or")
    assert stop_preview.status_code == 200


@pytest.mark.django_db
def test_phase1_step6_trips_and_step7_itinerary_preservation():
    call_command("seed_travel_data")
    u1 = User.objects.create_user(email="t1@example.com", username="t1", password="Password123!")
    u2 = User.objects.create_user(email="t2@example.com", username="t2", password="Password123!")
    kyoto = Destination.objects.get(slug="kyoto")

    c1 = APIClient()
    c1.force_authenticate(user=u1)
    c2 = APIClient()
    c2.force_authenticate(user=u2)

    # Create trip with 3 days
    t_resp = c1.post(
        "/api/v1/trips/",
        {
            "title": "Kyoto 3D",
            "starting_location": "Tokyo",
            "destination": kyoto.id,
            "departure_date": "2027-06-01",
            "return_date": "2027-06-03",
            "travelers_count": 2,
            "travel_type": "couple",
            "total_budget": "1200.00",
            "currency": "USD",
            "interests": ["culture", "food"],
        },
        format="json",
    )
    assert t_resp.status_code == 201
    trip_id = t_resp.data["id"]

    # Generate itinerary
    gen = c1.post(f"/api/v1/itineraries/trip/{trip_id}/", {}, format="json")
    assert gen.status_code == 201
    day1_acts_before = [a["title"] for a in gen.data["days"][0]["activities"]]
    day3_id = gen.data["days"][2]["id"]
    day3_act_id = gen.data["days"][2]["activities"][0]["id"]

    # Add custom activity to day 1 and verify regenerating day 2 preserves day 1 and day 3
    day1_id = gen.data["days"][0]["id"]
    custom = c1.post(
        "/api/v1/itineraries/activities/",
        {
            "day": day1_id,
            "time_slot": "evening",
            "start_time": "21:30",
            "end_time": "22:30",
            "duration_minutes": 60,
            "title": "Preserved Night Walk",
            "description": "Custom evening walk.",
            "location_name": "Gion",
            "estimated_cost": "0.00",
        },
        format="json",
    )
    assert custom.status_code == 201

    regen_d2 = c1.post(f"/api/v1/itineraries/trip/{trip_id}/days/2/regenerate/", {}, format="json")
    assert regen_d2.status_code == 200

    after = c1.get(f"/api/v1/itineraries/trip/{trip_id}/")
    day1_titles_after = [a["title"] for a in after.data["days"][0]["activities"]]
    assert "Preserved Night Walk" in day1_titles_after
    assert day1_acts_before[0] in day1_titles_after
    assert after.data["days"][2]["activities"][0]["id"] == day3_act_id

    # Invalid day/activity IDs
    assert c1.post(f"/api/v1/itineraries/trip/{trip_id}/days/99/regenerate/", {}, format="json").status_code == 400
    assert c1.get("/api/v1/itineraries/activities/999999/").status_code == 404

    # Invalid reorder payload should return 400 (not 500)
    bad_reorder = c1.post("/api/v1/itineraries/activities/reorder/", {"day_id": "abc", "activity_ids": []}, format="json")
    assert bad_reorder.status_code == 400

    # Cross-user day reassignment via PATCH must be blocked
    u2_trip = Trip.objects.create(
        user=u2,
        title="U2 Trip",
        starting_location="Osaka",
        destination=kyoto,
        departure_date=date(2027, 7, 1),
        return_date=date(2027, 7, 2),
        travelers_count=1,
        total_budget=Decimal("500.00"),
    )
    from apps.itinerary.services import ItineraryGeneratorService

    u2_itin = ItineraryGeneratorService.generate_for_trip(u2_trip)
    u2_day_id = u2_itin.days.first().id
    cross_patch = c1.patch(f"/api/v1/itineraries/activities/{custom.data['id']}/", {"day": u2_day_id}, format="json")
    assert cross_patch.status_code in (400, 403)

    # Reorder valid
    d1_ids = [a["id"] for a in after.data["days"][0]["activities"]]
    reorder_ok = c1.post(
        "/api/v1/itineraries/activities/reorder/",
        {"day_id": day1_id, "activity_ids": list(reversed(d1_ids))},
        format="json",
    )
    assert reorder_ok.status_code == 200
    assert [a["id"] for a in reorder_ok.data["activities"]] == list(reversed(d1_ids))

    # Delete trip
    assert c1.delete(f"/api/v1/trips/{trip_id}/").status_code == 204
    assert c1.get(f"/api/v1/trips/{trip_id}/").status_code == 404


@pytest.mark.django_db
def test_phase1_step8_budget_step9_weather_step10_maps():
    call_command("seed_travel_data")
    u1 = User.objects.create_user(email="b1@example.com", username="b1", password="Password123!")
    u2 = User.objects.create_user(email="b2@example.com", username="b2", password="Password123!")
    kyoto = Destination.objects.get(slug="kyoto")

    t1 = Trip.objects.create(
        user=u1,
        title="Budget Trip",
        starting_location="LA",
        destination=kyoto,
        departure_date=date(2027, 8, 1),
        return_date=date(2027, 8, 3),
        travelers_count=2,
        total_budget=Decimal("1000.00"),
    )
    t2 = Trip.objects.create(
        user=u2,
        title="Other Trip",
        starting_location="SF",
        destination=kyoto,
        departure_date=date(2027, 8, 1),
        return_date=date(2027, 8, 3),
        travelers_count=1,
        total_budget=Decimal("500.00"),
    )

    c1 = APIClient()
    c1.force_authenticate(user=u1)

    # Create, update, delete expense + invalid amount/date
    bad_exp = c1.post(
        "/api/v1/budgets/expenses/",
        {"trip": t1.id, "category": "food", "title": "Neg", "amount": "-5.00", "currency": "USD", "expense_date": "2027-08-01"},
        format="json",
    )
    assert bad_exp.status_code == 400

    bad_date = c1.post(
        "/api/v1/budgets/expenses/",
        {"trip": t1.id, "category": "food", "title": "BadDate", "amount": "15.00", "currency": "USD", "expense_date": "not-a-date"},
        format="json",
    )
    assert bad_date.status_code == 400

    exp = c1.post(
        "/api/v1/budgets/expenses/",
        {"trip": t1.id, "category": "food", "title": "Lunch", "amount": "40.00", "currency": "USD", "expense_date": "2027-08-01"},
        format="json",
    )
    assert exp.status_code == 201
    exp_id = exp.data["id"]

    # Cross-user trip reassignment on PATCH must be blocked
    cross_exp = c1.patch(f"/api/v1/budgets/expenses/{exp_id}/", {"trip": t2.id}, format="json")
    assert cross_exp.status_code in (400, 403)

    upd_exp = c1.patch(f"/api/v1/budgets/expenses/{exp_id}/", {"amount": "60.00"}, format="json")
    assert upd_exp.status_code == 200
    assert Decimal(upd_exp.data["amount"]) == Decimal("60.00")

    summary = c1.get(f"/api/v1/budgets/summary/{t1.id}/")
    assert summary.status_code == 200
    assert summary.data["total_spent"] == 60.0
    assert summary.data["remaining_amount"] == 940.0

    assert c1.delete(f"/api/v1/budgets/expenses/{exp_id}/").status_code == 204

    # Weather caching & timeout & invalid slug
    cache.clear()
    assert c1.get("/api/v1/weather/destination/no-such-city/").status_code == 404
    with patch("django.conf.settings.OPENWEATHER_API_KEY", "fake-key"):
        import requests as req_lib

        with patch("apps.weather.services.requests.get", side_effect=req_lib.Timeout("timed out")):
            timeout_resp = c1.get("/api/v1/weather/destination/kyoto/")
            assert timeout_resp.status_code == 200
            assert timeout_resp.data["available"] is False
            assert "timed out" in timeout_resp.data["message"].lower()

        # Verify midday forecast preference (should prefer 12:00:00 over 00:00:00 on day 2)
        mock_cur = Mock(
            status_code=200,
            json=lambda: {
                "main": {"temp": 20.0, "feels_like": 19.5, "humidity": 55},
                "wind": {"speed": 2.0},
                "weather": [{"main": "Clear", "description": "clear sky", "icon": "01d"}],
            },
        )
        mock_fc = Mock(
            status_code=200,
            json=lambda: {
                "list": [
                    {"dt_txt": "2027-08-01 00:00:00", "main": {"temp": 14.0, "humidity": 70}, "wind": {"speed": 1.0}, "weather": [{"main": "Clear", "description": "night", "icon": "01n"}]},
                    {"dt_txt": "2027-08-01 12:00:00", "main": {"temp": 24.0, "humidity": 45}, "wind": {"speed": 2.5}, "weather": [{"main": "Clear", "description": "sunny", "icon": "01d"}]},
                    {"dt_txt": "2027-08-02 00:00:00", "main": {"temp": 15.0, "humidity": 65}, "wind": {"speed": 1.2}, "weather": [{"main": "Clear", "description": "night2", "icon": "01n"}]},
                    {"dt_txt": "2027-08-02 12:00:00", "main": {"temp": 26.0, "humidity": 40}, "wind": {"speed": 3.0}, "weather": [{"main": "Clear", "description": "sunny2", "icon": "01d"}]},
                ]
            },
        )
        with patch("apps.weather.services.requests.get", side_effect=[mock_cur, mock_fc]):
            live_resp = c1.get("/api/v1/weather/destination/kyoto/")
            assert live_resp.status_code == 200
            assert live_resp.data["available"] is True
            assert live_resp.data["forecast"][0]["temp_c"] == 24.0
            assert live_resp.data["forecast"][1]["temp_c"] == 26.0

    # Maps endpoints (Ola Maps: Places, Geocoding, Directions)
    cfg = c1.get("/api/v1/maps/config/")
    assert cfg.status_code == 200
    assert cfg.data["provider"] == "ola_maps"
    assert c1.get("/api/v1/maps/destination/kyoto/markers/").status_code == 200
    with patch("apps.maps.services.MapsAndPlacesService._get_api_key", return_value="test-ola-key"), patch(
        "apps.maps.services.requests.get"
    ) as mock_ola_nearby:
        mock_ola_nearby.return_value = Mock(status_code=200, json=lambda: {"status": "ok", "predictions": []})
        places = c1.get("/api/v1/maps/destination/kyoto/places/")
        assert places.status_code == 200
        assert places.data["available"] is True
        assert places.data["source"] == "ola_places"
    route = c1.get(f"/api/v1/maps/trip/{t1.id}/route/")
    assert route.status_code == 200
    assert "waypoints" in route.data


@pytest.mark.django_db
def test_phase1_step11_reviews_step12_wishlist_step13_chatbot_step14_analytics():
    call_command("seed_travel_data")
    u1 = User.objects.create_user(email="w1@example.com", username="w1", password="Password123!")
    u2 = User.objects.create_user(email="w2@example.com", username="w2", password="Password123!")
    staff = User.objects.create_user(email="adm1@example.com", username="adm1", password="Password123!", is_staff=True)
    kyoto = Destination.objects.get(slug="kyoto")
    bali = Destination.objects.get(slug="bali")

    c1 = APIClient()
    c1.force_authenticate(user=u1)

    # Reviews: invalid rating, create, PUT, PATCH, delete
    assert c1.post("/api/v1/reviews/rate/", {"destination": kyoto.id, "score": 6}, format="json").status_code == 400
    assert c1.post("/api/v1/reviews/rate/", {"destination": kyoto.id, "score": 0}, format="json").status_code == 400

    rev = c1.post(
        "/api/v1/reviews/items/",
        {"destination": kyoto.id, "title": "Great temples", "comment": "Very peaceful early morning.", "score": 5},
        format="json",
    )
    assert rev.status_code == 201
    rev_id = rev.data["id"]

    # PATCH preserving destination
    rev_patch = c1.patch(f"/api/v1/reviews/items/{rev_id}/", {"title": "Updated headline", "score": 4}, format="json")
    assert rev_patch.status_code == 200
    assert rev_patch.data["rating_score"] == 4

    # PUT review
    rev_put = c1.put(
        f"/api/v1/reviews/items/{rev_id}/",
        {"destination": kyoto.id, "title": "Full PUT headline", "comment": "Full PUT comment text here.", "score": 5},
        format="json",
    )
    assert rev_put.status_code == 200

    # Wishlist items CRUD + PATCH preserves omitted fields
    w_create = c1.post(
        "/api/v1/wishlist/items/",
        {"item_type": "destination", "destination": kyoto.id, "notes": "Spring cherry blossoms"},
        format="json",
    )
    assert w_create.status_code == 201
    w_id = w_create.data["id"]
    assert c1.get(f"/api/v1/wishlist/items/{w_id}/").status_code == 200

    w_patch = c1.patch(f"/api/v1/wishlist/items/{w_id}/", {"notes": "Updated note"}, format="json")
    assert w_patch.status_code == 200
    assert w_patch.data["destination"] == kyoto.id
    assert w_patch.data["item_type"] == "destination"

    w_put = c1.put(
        f"/api/v1/wishlist/items/{w_id}/",
        {"item_type": "destination", "destination": bali.id, "notes": "Switched to Bali"},
        format="json",
    )
    assert w_put.status_code == 200
    assert w_put.data["destination"] == bali.id

    # Duplicate wishlist PUT returns 400 cleanly instead of IntegrityError 500
    w_other = c1.post(
        "/api/v1/wishlist/items/",
        {"item_type": "destination", "destination": kyoto.id, "notes": "Keep Kyoto"},
        format="json",
    )
    assert w_other.status_code == 201
    w_dup_put = c1.put(
        f"/api/v1/wishlist/items/{w_other.data['id']}/",
        {"item_type": "destination", "destination": bali.id, "notes": "Conflict"},
        format="json",
    )
    assert w_dup_put.status_code == 400
    c1.delete(f"/api/v1/wishlist/items/{w_other.data['id']}/")

    # SavedTrips CRUD + PATCH preserves omitted fields
    trip1 = Trip.objects.create(
        user=u1,
        title="Saved T1",
        starting_location="NY",
        destination=kyoto,
        departure_date=date(2027, 9, 1),
        return_date=date(2027, 9, 4),
        travelers_count=1,
        total_budget=Decimal("900.00"),
    )
    trip2_private = Trip.objects.create(
        user=u2,
        title="U2 Private Trip",
        starting_location="SF",
        destination=kyoto,
        departure_date=date(2027, 9, 1),
        return_date=date(2027, 9, 4),
        travelers_count=1,
        total_budget=Decimal("900.00"),
        is_shared=False,
    )
    st_create = c1.post(
        "/api/v1/wishlist/saved-trips/",
        {"trip": trip1.id, "folder_name": "Asia", "notes": "Top pick"},
        format="json",
    )
    assert st_create.status_code == 201
    st_id = st_create.data["id"]
    st_patch = c1.patch(f"/api/v1/wishlist/saved-trips/{st_id}/", {"notes": "Revised note"}, format="json")
    assert st_patch.status_code == 200
    assert st_patch.data["trip"] == trip1.id
    assert st_patch.data["folder_name"] == "Asia"

    # Cross-user SavedTrip PATCH blocked
    st_cross = c1.patch(f"/api/v1/wishlist/saved-trips/{st_id}/", {"trip": trip2_private.id}, format="json")
    assert st_cross.status_code == 403

    # Trip toggle-share respects string "false"
    share_off = c1.post(f"/api/v1/trips/{trip1.id}/toggle-share/", {"is_shared": "false"}, format="json")
    assert share_off.status_code == 200
    assert share_off.data["is_shared"] is False

    st_put = c1.put(
        f"/api/v1/wishlist/saved-trips/{st_id}/",
        {"trip": trip1.id, "folder_name": "Fall", "notes": "PUT note"},
        format="json",
    )
    assert st_put.status_code == 200
    assert st_put.data["folder_name"] == "Fall"
    assert c1.delete(f"/api/v1/wishlist/saved-trips/{st_id}/").status_code == 204
    assert c1.delete(f"/api/v1/wishlist/items/{w_id}/").status_code == 204

    # Chatbot: empty message rejected, ownership enforced, external failure handled
    conv = c1.post("/api/v1/chatbot/conversations/", {"title": "My Chat"}, format="json")
    assert conv.status_code == 201
    conv_id = conv.data["id"]
    assert c1.post(f"/api/v1/chatbot/conversations/{conv_id}/messages/", {"content": ""}, format="json").status_code == 400

    c2 = APIClient()
    c2.force_authenticate(user=u2)
    assert c2.get(f"/api/v1/chatbot/conversations/{conv_id}/").status_code == 404

    # Admin analytics string boolean trap check ("false" must not become True!)
    c_staff = APIClient()
    c_staff.force_authenticate(user=staff)
    upd_u = c_staff.patch(f"/api/v1/analytics/admin/users/{u2.id}/", {"is_active": "false"}, format="json")
    assert upd_u.status_code == 200
    assert upd_u.data["is_active"] is False
