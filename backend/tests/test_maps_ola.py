"""Backend test suite for Ola Maps REST services, caching, and monthly usage controls."""
from unittest.mock import Mock, patch

import pytest
import requests as req_lib
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from apps.destinations.models import Attraction, Destination, Hotel, Restaurant
from apps.maps.services import decode_encoded_polyline
from apps.maps.usage import OlaMapsUsageTracker

User = get_user_model()


def _create_munnar():
    dest = Destination.objects.create(
        name="Munnar",
        slug="munnar",
        country="India",
        region="Kerala",
        short_tagline="Tea hills",
        description="Misty hill station in Kerala.",
        image_url="https://example.com/munnar.jpg",
        latitude=10.0889,
        longitude=77.0595,
        estimated_daily_budget=75,
        currency="USD",
    )
    Attraction.objects.create(
        destination=dest,
        name="Eravikulam National Park",
        category="Nature",
        description="Mountain wildlife sanctuary",
        latitude=10.1960,
        longitude=77.0043,
        estimated_cost=10,
        currency="USD",
    )
    Hotel.objects.create(
        destination=dest,
        name="Tea County Hotel",
        category="Resort",
        description="Scenic resort",
        address="Munnar Center",
        latitude=10.0850,
        longitude=77.0610,
        price_per_night=80,
        currency="USD",
    )
    Restaurant.objects.create(
        destination=dest,
        name="Saravana Bhavan",
        cuisine_type="South Indian",
        description="Vegetarian dining",
        address="MG Road, Munnar",
        latitude=10.0890,
        longitude=77.0590,
        average_cost=12,
        currency="USD",
    )
    return dest


@pytest.mark.django_db
def test_ola_maps_config_and_usage_endpoints():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    client = APIClient()

    with override_settings(OLA_MAPS_API_KEY="", OLA_MAPS_ENABLE_API=True):
        resp = client.get("/api/v1/maps/config/")
        assert resp.status_code == 200
        assert resp.data["provider"] == "ola_maps"
        assert resp.data["places_configured"] is False
        assert resp.data["geocoding_configured"] is False
        assert resp.data["routes_configured"] is False
        assert "OLA_MAPS_API_KEY" in resp.data["setup_note"]

    with override_settings(OLA_MAPS_API_KEY="ola-secret-key", OLA_MAPS_ENABLE_API=True):
        resp2 = client.get("/api/v1/maps/config/")
        assert resp2.status_code == 200
        assert resp2.data["places_configured"] is True
        assert resp2.data["geocoding_configured"] is True
        assert resp2.data["routes_configured"] is True
        assert resp2.data["setup_note"] is None
        assert "ola-secret-key" not in str(resp2.data)

    # Dynamic map load tracking and soft limit enforcement
    with override_settings(OLA_MAPS_MONTHLY_SOFT_LIMIT=1, OLA_MAPS_ENFORCE_LIMIT=True, OLA_MAPS_ENABLE_API=True):
        first = client.post("/api/v1/maps/usage/map-load/", {"destination_slug": "munnar"}, format="json")
        assert first.status_code == 200
        assert first.data["allowed"] is True
        assert first.data["usage"]["counters"]["dynamic_map_loads"] == 1

        second = client.post("/api/v1/maps/usage/map-load/", {"destination_slug": "munnar"}, format="json")
        assert second.status_code == 200
        assert second.data["allowed"] is False
        assert second.data["source"] == "usage_limit_reached"

        summary = client.get("/api/v1/maps/usage/")
        assert summary.status_code == 200
        assert "dynamic_map_loads" in summary.data["warning_buckets"]


@pytest.mark.django_db
def test_destination_database_markers():
    _create_munnar()
    client = APIClient()
    resp = client.get("/api/v1/maps/destination/munnar/markers/")
    assert resp.status_code == 200
    assert resp.data["destination"]["name"] == "Munnar"
    assert len(resp.data["markers"]) == 3
    assert all(m["data_origin"] == "database" for m in resp.data["markers"])


@pytest.mark.django_db
def test_nearby_places_unconfigured_and_disabled():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    _create_munnar()
    client = APIClient()

    with override_settings(OLA_MAPS_API_KEY=""):
        resp = client.get("/api/v1/maps/destination/munnar/nearby/?category=all&radius=5000")
        assert resp.status_code == 200
        assert resp.data["available"] is False
        assert resp.data["source"] == "unconfigured"
        assert resp.data["results"] == []

    with override_settings(OLA_MAPS_API_KEY="ola-secret", OLA_MAPS_ENABLE_API=False):
        disabled = client.get("/api/v1/maps/destination/munnar/nearby/?category=hotel&radius=5000")
        assert disabled.status_code == 200
        assert disabled.data["available"] is False
        assert disabled.data["source"] == "api_disabled"


@pytest.mark.django_db
def test_nearby_places_success_dedup_caching_and_usage_tracking():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    _create_munnar()
    client = APIClient()

    ola_payload = {
        "status": "ok",
        "predictions": [
            {
                "place_id": "ola-platform:hotel_1",
                "structured_formatting": {"main_text": "Windermere Estate"},
                "description": "Windermere Estate, Kallar, Munnar",
                "geometry": {"location": {"lat": 10.056, "lng": 77.018}},
                "types": ["lodging"],
                "distance_meters": 1822,
                "rating": 4.7,
                "user_ratings_total": 420,
                "photos": [{"photo_reference": "ola_photo_ref_001"}],
            },
            {
                "place_id": "ola-platform:hotel_1",
                "structured_formatting": {"main_text": "Windermere Estate"},
                "description": "Windermere Estate, Kallar, Munnar",
                "geometry": {"location": {"lat": 10.056, "lng": 77.018}},
                "types": ["lodging"],
            },
            {
                "place_id": "ola-platform:cafe_1",
                "structured_formatting": {"main_text": "Tea Leaf Cafe"},
                "description": "Tea Leaf Cafe, Munnar Town",
                "geometry": {"location": {"lat": 10.089, "lng": 77.060}},
                "types": ["cafe", "restaurant"],
                "rating": 0,
                "user_ratings_total": 0,
            },
        ],
    }

    with override_settings(OLA_MAPS_API_KEY="ola-secret-key"), patch(
        "apps.maps.services.requests.get"
    ) as mock_get:
        mock_get.return_value = Mock(status_code=200, json=lambda: ola_payload)
        resp = client.get("/api/v1/maps/destination/munnar/nearby/?category=all&radius=5000")
        assert resp.status_code == 200
        assert resp.data["available"] is True
        assert resp.data["source"] == "ola_places"
        assert resp.data["cached"] is False
        assert resp.data["count"] == 2
        assert resp.data["duplicates_removed"] >= 1
        assert resp.data["category_counts"]["hotel"] == 1
        assert resp.data["category_counts"]["cafe"] == 1
        assert resp.data["results"][0]["metadata"]["distance_meters"] == "1822"
        assert resp.data["results"][1]["rating"] is None
        assert resp.data["results"][1]["user_rating_count"] is None
        assert resp.data["results"][0]["photo_url"].startswith("/api/v1/maps/places/photo/?photo_reference=")
        assert "ola-secret-key" not in str(resp.data)
        assert mock_get.call_count == 4
        for call in mock_get.call_args_list:
            assert "/places/v1/nearbysearch/advanced" in call.args[0]
            assert call.kwargs["params"]["withCentroid"] == "true"

        # Second call served strictly from cache without upstream call or usage increment
        cached_resp = client.get("/api/v1/maps/destination/munnar/nearby/?category=all&radius=5000")
        assert cached_resp.status_code == 200
        assert cached_resp.data["cached"] is True
        assert mock_get.call_count == 4
        assert OlaMapsUsageTracker.get_summary()["counters"]["nearby_search"] == 4

        # Hotel category must query valid Ola type 'lodging' (not invalid 'hotel'/'resort')
        hotel_resp = client.get("/api/v1/maps/destination/munnar/nearby/?category=hotel&radius=5000")
        assert hotel_resp.status_code == 200
        assert hotel_resp.data["available"] is True
        assert mock_get.call_args.kwargs["params"]["types"] == "lodging"


@pytest.mark.django_db
def test_nearby_places_errors_and_monthly_limit():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    _create_munnar()
    client = APIClient()

    with override_settings(
        OLA_MAPS_API_KEY="ola-secret-key",
        OLA_MAPS_MONTHLY_SOFT_LIMIT=3,
        OLA_MAPS_ENFORCE_LIMIT=True,
    ), patch("apps.maps.services.requests.get") as mock_get:
        mock_get.return_value = Mock(
            status_code=403,
            json=lambda: {"error_message": "Invalid Ola Maps API key"},
            text="Forbidden",
        )
        r403 = client.get("/api/v1/maps/destination/munnar/nearby/?category=hotel&radius=5000")
        assert r403.status_code == 200
        assert r403.data["available"] is False
        assert r403.data["source"] == "ola_places_error"
        assert "Invalid Ola Maps API key" in r403.data["message"]

        mock_get.return_value = Mock(status_code=429, json=lambda: {"error_message": "Rate limit exceeded"}, text="429")
        r429 = client.get("/api/v1/maps/destination/munnar/nearby/?category=hotel&radius=5000")
        assert r429.status_code == 200
        assert r429.data["available"] is False
        assert r429.data["source"] == "ola_places_rate_limited"

        mock_get.side_effect = req_lib.Timeout("timed out")
        r_to = client.get("/api/v1/maps/destination/munnar/nearby/?category=hotel&radius=5000")
        assert r_to.status_code == 200
        assert r_to.data["available"] is False
        assert r_to.data["source"] == "ola_places_error"

        # 4th call blocked locally because limit=3 was hit
        r_limit = client.get("/api/v1/maps/destination/munnar/nearby/?category=hotel&radius=5000")
        assert r_limit.status_code == 200
        assert r_limit.data["available"] is False
        assert r_limit.data["source"] == "usage_limit_reached"
        assert mock_get.call_count == 3


@pytest.mark.django_db
def test_places_autocomplete_details_and_photo_proxy():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    client = APIClient()

    assert client.get("/api/v1/maps/places/autocomplete/?q=a").status_code == 400

    with override_settings(OLA_MAPS_API_KEY="ola-secret-key"), patch(
        "apps.maps.services.requests.get"
    ) as mock_get:
        mock_get.return_value = Mock(
            status_code=200,
            json=lambda: {
                "status": "ok",
                "predictions": [
                    {
                        "place_id": "ola-platform:tea_museum",
                        "description": "Munnar Tea Museum, Kerala",
                        "structured_formatting": {
                            "main_text": "Munnar Tea Museum",
                            "secondary_text": "Munnar, Kerala, India",
                        },
                        "geometry": {"location": {"lat": 10.089, "lng": 77.060}},
                        "types": ["museum", "tourist_attraction"],
                    }
                ],
            },
        )
        ac = client.get("/api/v1/maps/places/autocomplete/?q=Munnar+Tea&lat=10.0889&lon=77.0595")
        assert ac.status_code == 200
        assert ac.data["available"] is True
        assert ac.data["source"] == "ola_places"
        assert ac.data["results"][0]["place_id"] == "ola-platform:tea_museum"
        assert ac.data["results"][0]["main_text"] == "Munnar Tea Museum"

        mock_get.return_value = Mock(
            status_code=200,
            json=lambda: {
                "status": "ok",
                "result": {
                    "place_id": "ola-platform:tea_museum",
                    "name": "Munnar Tea Museum",
                    "formatted_address": "Nallathanni Estate, Munnar",
                    "geometry": {"location": {"lat": 10.089, "lng": 77.060}},
                    "types": ["museum"],
                    "rating": 4.4,
                    "user_ratings_total": 8900,
                    "opening_hours": {"weekday_text": ["Tuesday: 9:00 AM - 5:00 PM"]},
                    "photos": [{"photo_reference": "ola_photo_ref_museum_1"}],
                },
            },
        )
        det = client.get("/api/v1/maps/places/ola-platform:tea_museum/")
        assert det.status_code == 200
        assert det.data["available"] is True
        assert det.data["result"]["name"] == "Munnar Tea Museum"
        assert det.data["result"]["rating"] == 4.4
        assert det.data["result"]["photo_urls"] == ["ola_photo_ref_museum_1"]

        # Photo proxy validates photo_reference (SSRF guard) and proxies image bytes cleanly
        assert client.get("/api/v1/maps/places/photo/?photo_reference=http://evil.local/foo").status_code == 400
        mock_get.return_value = Mock(
            status_code=200,
            content=b"fake-ola-jpeg",
            headers={"Content-Type": "image/jpeg"},
        )
        photo_resp = client.get("/api/v1/maps/places/photo/?photo_reference=ola_photo_ref_museum_1&maxWidthPx=400")
        assert photo_resp.status_code == 200
        assert photo_resp.content == b"fake-ola-jpeg"
        assert "ola-secret-key" not in str(det.data)


@pytest.mark.django_db
def test_ola_geocoding_forward_and_reverse():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    client = APIClient()

    with override_settings(OLA_MAPS_API_KEY="ola-secret-key"), patch(
        "apps.maps.services.requests.get"
    ) as mock_get:
        mock_get.return_value = Mock(
            status_code=200,
            json=lambda: {
                "status": "ok",
                "geocodingResults": [
                    {
                        "place_id": "ola-platform:munnar_city",
                        "formatted_address": "Munnar, Kerala 685612, India",
                        "geometry": {"location": {"lat": 10.0889, "lng": 77.0595}},
                        "types": ["locality"],
                        "address_components": [
                            {"long_name": "Munnar", "types": ["locality"]},
                            {"long_name": "Kerala", "types": ["administrative_area_level_1"]},
                        ],
                    }
                ],
            },
        )
        fwd = client.get("/api/v1/maps/geocode/search/?q=Munnar+Kerala")
        assert fwd.status_code == 200
        assert fwd.data["available"] is True
        assert fwd.data["source"] == "ola_geocoding"
        assert fwd.data["results"][0]["latitude"] == 10.0889
        assert "ola-secret-key" not in str(fwd.data)

        rev = client.get("/api/v1/maps/geocode/reverse/?lat=10.0889&lon=77.0595")
        assert rev.status_code == 200
        assert rev.data["available"] is True
        assert "Munnar" in rev.data["result"]["display_name"]


def test_decode_encoded_polyline():
    coords = decode_encoded_polyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")
    assert len(coords) == 3
    assert abs(coords[0][0] - 38.5) < 1e-4
    assert abs(coords[0][1] - (-120.2)) < 1e-4
    assert abs(coords[1][0] - 40.7) < 1e-4
    assert abs(coords[2][1] - (-126.453)) < 1e-4


@pytest.mark.django_db
def test_ola_directions_auth_modes_unsupported_and_alternatives():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    user = User.objects.create_user(email="route@example.com", username="routeuser", password="Password123!")
    anon = APIClient()
    payload = {
        "coordinates": [
            {"latitude": 10.089, "longitude": 77.060},
            {"latitude": 10.104, "longitude": 77.132},
        ],
        "profile": "driving",
        "alternatives": True,
    }
    assert anon.post("/api/v1/maps/directions/", payload, format="json").status_code == 401

    client = APIClient()
    client.force_authenticate(user=user)

    ola_routes_payload = {
        "status": "success",
        "routes": [
            {
                "summary": "SH18 Scenic Route",
                "overview_polyline": "_p~iF~ps|U_ulLnnqC_mqNvxq`@",
                "legs": [
                    {
                        "distance": 13100,
                        "duration": 1240,
                        "steps": [
                            {
                                "distance": 850,
                                "duration": 90,
                                "instruction": "Head east on <b>Munnar-Top Station Hwy</b>",
                                "maneuver": "depart",
                            }
                        ],
                    }
                ],
            },
            {
                "summary": "Alt Valley Rd",
                "overview_polyline": "_p~iF~ps|U_ulLnnqC",
                "legs": [{"distance": 14800, "duration": 1500, "steps": []}],
            },
        ],
    }

    with override_settings(OLA_MAPS_API_KEY="ola-secret-key"), patch(
        "apps.maps.services.requests.post"
    ) as mock_post:
        mock_post.return_value = Mock(status_code=200, json=lambda: ola_routes_payload)
        resp = client.post("/api/v1/maps/directions/", payload, format="json")
        assert resp.status_code == 200
        assert resp.data["available"] is True
        assert resp.data["source"] == "ola_routes"
        assert resp.data["travel_mode"] == "driving"
        assert resp.data["distance_km"] == 13.1
        assert resp.data["duration_minutes"] == 20.7
        assert len(resp.data["geometry"]) == 3
        assert resp.data["segments"][0]["steps"][0]["instruction"] == "Head east on Munnar-Top Station Hwy"
        assert len(resp.data["alternative_routes"]) == 1
        assert "ola-secret-key" not in str(resp.data)

        # Unsupported mode upstream (e.g., HTTP 400 on cycling/walking)
        mock_post.return_value = Mock(
            status_code=400,
            json=lambda: {"error_message": "Travel mode cycling is not supported in this corridor"},
            text="Bad Request",
        )
        unsupported = client.post(
            "/api/v1/maps/directions/",
            {**payload, "profile": "cycling", "alternatives": False},
            format="json",
        )
        assert unsupported.status_code == 200
        assert unsupported.data["available"] is False
        assert unsupported.data["source"] == "unsupported_travel_mode"
        assert "cycling" in unsupported.data["message"].lower()

        # Unknown profile rejected by serializer with 400
        invalid = client.post(
            "/api/v1/maps/directions/",
            {**payload, "profile": "helicopter"},
            format="json",
        )
        assert invalid.status_code == 400


@pytest.mark.django_db
def test_ola_oauth_client_credentials_and_domain_restriction_diagnostic():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    _create_munnar()
    client = APIClient()

    # 1. Domain restriction error (HTTP 403 "Domain  is not allowed.") includes actionable server-side note
    with override_settings(OLA_MAPS_API_KEY="browser-restricted-key", OLA_MAPS_CLIENT_ID="", OLA_MAPS_CLIENT_SECRET=""), patch(
        "apps.maps.services.requests.get"
    ) as mock_get:
        mock_get.return_value = Mock(
            status_code=403,
            json=lambda: {"message": "Domain  is not allowed."},
            text="Forbidden",
        )
        resp = client.get("/api/v1/maps/destination/munnar/nearby/?category=all&radius=5000")
        assert resp.status_code == 200
        assert resp.data["available"] is False
        assert resp.data["source"] == "ola_places_error"
        assert "Domain  is not allowed." in resp.data["message"]
        assert "OLA_MAPS_CLIENT_ID" in resp.data["message"]

    # 2. OAuth 2.0 client_credentials token exchange + Authorization Bearer header + token reuse
    cache.clear()
    with override_settings(
        OLA_MAPS_API_KEY="",
        OLA_MAPS_CLIENT_ID="cid-123",
        OLA_MAPS_CLIENT_SECRET="csecret-xyz",
    ), patch("apps.maps.services.requests.post") as mock_post, patch(
        "apps.maps.services.requests.get"
    ) as mock_get:
        mock_post.return_value = Mock(
            status_code=200,
            json=lambda: {"access_token": "oauth-token-abc", "expires_in": 900},
        )
        mock_get.return_value = Mock(status_code=200, json=lambda: {"status": "ok", "predictions": []})

        cfg = client.get("/api/v1/maps/config/")
        assert cfg.status_code == 200
        assert cfg.data["auth_mode"] == "oauth_client_credentials"
        assert cfg.data["places_configured"] is True

        nearby = client.get("/api/v1/maps/destination/munnar/nearby/?category=all&radius=5000")
        assert nearby.status_code == 200
        assert nearby.data["available"] is True
        sent_headers = mock_get.call_args.kwargs["headers"]
        sent_params = mock_get.call_args.kwargs["params"]
        assert sent_headers["Authorization"] == "Bearer oauth-token-abc"
        assert "api_key" not in sent_params
        assert "csecret-xyz" not in str(nearby.data)
        assert mock_post.call_count == 1


@pytest.mark.django_db
def test_nearby_places_by_coordinates_validation_caching_and_address_sanitization():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    client = APIClient()

    # Reject missing / invalid coordinates and radius
    assert client.get("/api/v1/maps/nearby/").status_code == 400
    assert client.get("/api/v1/maps/nearby/?latitude=999&longitude=78.4").status_code == 400
    assert client.get("/api/v1/maps/nearby/?latitude=17.38&longitude=abc").status_code == 400
    assert client.get("/api/v1/maps/nearby/?latitude=17.38&longitude=78.48&radius=100").status_code == 400
    assert client.get("/api/v1/maps/nearby/?latitude=17.38&longitude=78.48&max_results=99").status_code == 400

    ola_payload = {
        "status": "ok",
        "predictions": [
            {
                "place_id": "ola-platform:coord_h1",
                "structured_formatting": {
                    "main_text": "Central Residency",
                    "secondary_text": "Banjara Hills, Road No 12",
                },
                "formatted_address": "NA",
                "vicinity": "N/A",
                "geometry": {"location": {"lat": 17.412, "lng": 78.448}},
                "types": ["lodging"],
                "distance_meters": 450,
            },
            {
                "place_id": "ola-platform:coord_h2",
                "structured_formatting": {"main_text": "Plain Lodge"},
                "formatted_address": "NA",
                "vicinity": "null",
                "description": "undefined",
                "geometry": {"location": {"lat": 17.415, "lng": 78.451}},
                "types": ["lodging"],
            },
        ],
    }

    with override_settings(OLA_MAPS_API_KEY="ola-secret-key"), patch(
        "apps.maps.services.requests.get"
    ) as mock_get:
        mock_get.return_value = Mock(status_code=200, json=lambda: ola_payload)
        resp = client.get(
            "/api/v1/maps/nearby/?latitude=17.4120&longitude=78.4480&category=hotel&radius=5000&max_results=10"
        )
        assert resp.status_code == 200
        assert resp.data["available"] is True
        assert resp.data["count"] == 2
        assert resp.data["results"][0]["address"] == "Banjara Hills, Road No 12"
        assert resp.data["results"][1]["address"] is None
        assert resp.data["cached"] is False
        assert mock_get.call_count == 1

        # Second identical coordinate request hits cache
        cached_resp = client.get(
            "/api/v1/maps/nearby/?latitude=17.4120&longitude=78.4480&category=hotel&radius=5000&max_results=10"
        )
        assert cached_resp.status_code == 200
        assert cached_resp.data["cached"] is True
        assert mock_get.call_count == 1


@pytest.mark.django_db
def test_place_details_sanitizes_website_phone_and_zero_rating():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    client = APIClient()

    with override_settings(OLA_MAPS_API_KEY="ola-secret-key"), patch(
        "apps.maps.services.requests.get"
    ) as mock_get:
        # Placeholder NA website/phone & zero rating (actual Munnar Town response pattern)
        mock_get.return_value = Mock(
            status_code=200,
            json=lambda: {
                "status": "ok",
                "result": {
                    "place_id": "ola-platform:munnar-town-test",
                    "name": "Munnar Town",
                    "formatted_address": "Nullatanni, Munnar, Kerala",
                    "geometry": {"location": {"lat": 10.0887, "lng": 77.0594}},
                    "types": ["tourist_attraction"],
                    "website": "NA",
                    "formatted_phone_number": "NA",
                    "rating": 0,
                    "user_ratings_total": 0,
                },
            },
        )
        res = client.get("/api/v1/maps/places/ola-platform:munnar-town-test/")
        assert res.status_code == 200
        assert res.data["result"]["website"] is None
        assert res.data["result"]["phone"] is None
        assert res.data["result"]["rating"] is None
        assert res.data["result"]["user_rating_count"] is None

        # Domain without scheme normalized to https://
        mock_get.return_value = Mock(
            status_code=200,
            json=lambda: {
                "status": "ok",
                "result": {
                    "place_id": "ola-platform:valid-site-test",
                    "name": "Tea Estate Resort",
                    "geometry": {"location": {"lat": 10.09, "lng": 77.06}},
                    "website": "example-resort.in/stay",
                },
            },
        )
        res2 = client.get("/api/v1/maps/places/ola-platform:valid-site-test/")
        assert res2.status_code == 200
        assert res2.data["result"]["website"] == "https://example-resort.in/stay"


@pytest.mark.django_db
def test_calculate_route_rejects_same_location_and_zero_distance_without_caching():
    cache.clear()
    OlaMapsUsageTracker.reset_for_tests()
    user = User.objects.create_user(username="route_tester", email="route_tester@example.com", password="Password123!")
    client = APIClient()
    client.force_authenticate(user=user)

    # Same coordinates rejected immediately without upstream call
    same = client.post(
        "/api/v1/maps/directions/",
        {
            "coordinates": [
                {"latitude": 15.6305, "longitude": 73.7336},
                {"latitude": 15.6305, "longitude": 73.7336},
            ],
            "profile": "driving",
        },
        format="json",
    )
    assert same.status_code == 200
    assert same.data["available"] is False
    assert same.data["source"] == "same_location"

    with override_settings(OLA_MAPS_API_KEY="ola-secret-key"), patch(
        "apps.maps.services.requests.post"
    ) as mock_post:
        # Upstream returning 0 distance / 0 duration for distinct locations must NOT succeed or cache
        mock_post.return_value = Mock(
            status_code=200,
            json=lambda: {
                "routes": [{"legs": [{"distance": 0, "duration": 0, "steps": []}], "overview_polyline": ""}]
            },
        )
        zero_resp = client.post(
            "/api/v1/maps/directions/",
            {
                "coordinates": [
                    {"latitude": 15.6305, "longitude": 73.7336},
                    {"latitude": 15.5439, "longitude": 73.7553},
                ],
                "profile": "driving",
            },
            format="json",
        )
        assert zero_resp.status_code == 200
        assert zero_resp.data["available"] is False
        assert zero_resp.data["source"] == "invalid_route_response"

        # Next valid response succeeds and converts metres->km, seconds->mins accurately
        mock_post.return_value = Mock(
            status_code=200,
            json=lambda: {
                "routes": [
                    {
                        "summary": "Morjim to Calangute",
                        "overview_polyline": "_p~iF~ps|U_ulLnnqC",
                        "legs": [{"distance": 17176, "duration": 1505, "steps": []}],
                    }
                ]
            },
        )
        ok_resp = client.post(
            "/api/v1/maps/directions/",
            {
                "coordinates": [
                    {"latitude": 15.6305, "longitude": 73.7336},
                    {"latitude": 15.5439, "longitude": 73.7553},
                ],
                "profile": "driving",
            },
            format="json",
        )
        assert ok_resp.status_code == 200
        assert ok_resp.data["available"] is True
        assert ok_resp.data["distance_km"] == 17.18
        assert ok_resp.data["duration_minutes"] == 25.1
        assert mock_post.call_count == 2

