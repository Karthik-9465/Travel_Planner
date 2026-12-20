
from unittest.mock import Mock, patch

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.destinations.models import Destination


User = get_user_model()


@pytest.mark.django_db
def test_wishlist_reviews_admin_rbac_and_integrations():

    call_command("seed_travel_data")

    user = User.objects.create_user(
        email="user1@example.com",
        username="user1",
        password="Password123!",
    )

    staff = User.objects.create_user(
        email="staff@example.com",
        username="staff",
        password="Password123!",
        is_staff=True,
    )

    bali = Destination.objects.get(slug="bali")

    client = APIClient()
    client.force_authenticate(user=user)

    # --------------------------------------------------
    # 1. Health Check
    # --------------------------------------------------

    health = client.get("/api/health/")

    assert health.status_code == 200
    assert health.data["status"] == "healthy"

    # --------------------------------------------------
    # 2. Wishlist Add and Duplicate Prevention
    # --------------------------------------------------

    w1 = client.post(
        "/api/v1/wishlist/items/",
        {
            "item_type": "destination",
            "destination": bali.id,
        },
        format="json",
    )

    assert w1.status_code == 201

    w2 = client.post(
        "/api/v1/wishlist/items/",
        {
            "item_type": "destination",
            "destination": bali.id,
        },
        format="json",
    )

    assert w2.status_code == 200

    # --------------------------------------------------
    # 3. Review Creation and Duplicate Prevention
    # --------------------------------------------------

    r1 = client.post(
        "/api/v1/reviews/items/",
        {
            "destination": bali.id,
            "title": "Lush landscapes",
            "comment": "Loved Ubud terraces!",
            "score": 5,
        },
        format="json",
    )

    assert r1.status_code == 201

    r2 = client.post(
        "/api/v1/reviews/items/",
        {
            "destination": bali.id,
            "title": "Second review",
            "comment": "Duplicate!",
            "score": 4,
        },
        format="json",
    )

    assert r2.status_code == 400

    # --------------------------------------------------
    # 4. Weather Unavailable Without API Key
    # --------------------------------------------------

    weather_unavail = client.get(
        "/api/v1/weather/destination/bali/"
    )

    assert weather_unavail.status_code == 200
    assert weather_unavail.data["available"] is False
    assert weather_unavail.data["is_live_forecast"] is False

    # --------------------------------------------------
    # 5. Weather Integration with Mocked API
    # --------------------------------------------------

    with patch(
        "django.conf.settings.OPENWEATHER_API_KEY",
        "test-owm-key",
    ):

        mock_cur = Mock(status_code=200)

        mock_cur.json.return_value = {
            "main": {
                "temp": 29.5,
                "feels_like": 32.0,
                "humidity": 72,
            },
            "wind": {
                "speed": 4.2,
            },
            "weather": [
                {
                    "main": "Clouds",
                    "description": "scattered clouds",
                    "icon": "03d",
                }
            ],
        }

        mock_fc = Mock(status_code=200)

        mock_fc.json.return_value = {
            "list": [
                {
                    "dt_txt": "2026-12-08 12:00:00",
                    "main": {
                        "temp": 30.0,
                        "humidity": 70,
                    },
                    "wind": {
                        "speed": 3.5,
                    },
                    "weather": [
                        {
                            "main": "Clear",
                            "description": "clear sky",
                            "icon": "01d",
                        }
                    ],
                }
            ]
        }

        with patch(
            "apps.weather.services.requests.get",
            side_effect=[mock_cur, mock_fc],
        ):

            weather_live = client.get(
                "/api/v1/weather/destination/bali/"
            )

            assert weather_live.status_code == 200
            assert weather_live.data["available"] is True
            assert weather_live.data["current"]["temp_c"] == 29.5

        from django.core.cache import cache

        cache.clear()
        mock_401 = Mock(
            status_code=401,
            headers={"Content-Type": "application/json"},
            json=lambda: {"message": "Invalid API key."},
        )
        with patch("apps.weather.services.requests.get", return_value=mock_401) as get_401:
            w401 = client.get("/api/v1/weather/destination/bali/")
            assert w401.status_code == 200
            assert w401.data["available"] is False
            assert "invalid or unauthorized" in w401.data["message"].lower()
            assert "test-owm-key" not in str(w401.data)
            assert get_401.call_count == 1

        cache.clear()
        mock_403 = Mock(
            status_code=403,
            headers={"Content-Type": "application/json"},
            json=lambda: {"message": "Plan restricted"},
        )
        with patch("apps.weather.services.requests.get", side_effect=[mock_cur, mock_403]):
            w_partial = client.get("/api/v1/weather/destination/bali/")
            assert w_partial.status_code == 200
            assert w_partial.data["available"] is True
            assert w_partial.data["current"]["temp_c"] == 29.5
            assert w_partial.data["forecast"] == []
            assert "not authorized" in w_partial.data["message"].lower()

        cache.clear()
        mock_429 = Mock(status_code=429, headers={"Content-Type": "application/json"}, json=lambda: {})
        with patch("apps.weather.services.requests.get", return_value=mock_429):
            w429 = client.get("/api/v1/weather/destination/bali/")
            assert w429.status_code == 200
            assert w429.data["available"] is False
            assert "rate limit" in w429.data["message"].lower()

    # --------------------------------------------------
    # 6. Chatbot Unconfigured Response
    # --------------------------------------------------

    conv = client.post(
        "/api/v1/chatbot/conversations/",
        {
            "title": "Bali Help",
        },
        format="json",
    )

    assert conv.status_code == 201

    conv_id = conv.data["id"]

    msg_unavail = client.post(
        f"/api/v1/chatbot/conversations/{conv_id}/messages/",
        {
            "content": "Suggest 3 cultural sites in Bali",
        },
        format="json",
    )

    assert msg_unavail.status_code == 503
    assert msg_unavail.data["configured"] is False

    # --------------------------------------------------
    # 7. Chatbot Successful Mocked AI Response
    # --------------------------------------------------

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
                            '{"reply": "Consider Uluwatu Temple, '
                            'Tirta Empul, and Ubud Palace. '
                            'Verify local hours before visiting.", '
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

            retry_resp = client.post(
                f"/api/v1/chatbot/conversations/{conv_id}/retry/",
                {},
                format="json",
            )

            assert retry_resp.status_code == 200

            assert (
                "Uluwatu"
                in retry_resp.data["assistant_message"]["content"]
            )

    # --------------------------------------------------
    # 8. Admin RBAC Enforcement
    # --------------------------------------------------

    assert (
        client.get("/api/v1/analytics/admin/overview/").status_code
        == 403
    )

    assert (
        client.get("/api/v1/analytics/admin/users/").status_code
        == 403
    )

    # --------------------------------------------------
    # 9. Staff Admin Access
    # --------------------------------------------------

    staff_client = APIClient()
    staff_client.force_authenticate(user=staff)

    admin_overview = staff_client.get(
        "/api/v1/analytics/admin/overview/"
    )

    assert admin_overview.status_code == 200

    assert admin_overview.data["kpis"]["total_destinations"] >= 12
