import time
import logging
import requests
from django.conf import settings
from django.core.cache import cache
from apps.destinations.models import Destination

logger = logging.getLogger(__name__)


class WeatherService:
    """OpenWeatherMap integration with independent current/forecast calls, caching, and safe error reporting."""

    CURRENT_URL = "https://api.openweathermap.org/data/2.5/weather"
    FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast"

    @classmethod
    def _request_with_retry(
        cls, url: str, params: dict, timeout: float = 6.0, retries: int = 2
    ) -> tuple[dict | None, str | None, int | None]:
        last_err = None
        last_status = None
        for attempt in range(retries + 1):
            try:
                resp = requests.get(url, params=params, timeout=timeout)
                last_status = resp.status_code
                if resp.status_code == 200:
                    return resp.json(), None, 200

                provider_msg = ""
                try:
                    if "json" in resp.headers.get("Content-Type", "").lower():
                        provider_msg = str(resp.json().get("message") or "").strip()
                except ValueError:
                    provider_msg = ""

                if resp.status_code == 401:
                    detail = f" ({provider_msg})" if provider_msg else ""
                    return None, f"OpenWeatherMap API key is invalid or unauthorized{detail}.", 401
                if resp.status_code == 403:
                    detail = f" ({provider_msg})" if provider_msg else ""
                    return None, f"OpenWeatherMap API key is not authorized for this endpoint{detail}.", 403
                if resp.status_code == 429:
                    return None, "OpenWeatherMap API rate limit or quota exceeded.", 429
                if resp.status_code == 400:
                    return None, f"Invalid weather request parameters{f': {provider_msg}' if provider_msg else '.'}", 400

                last_err = f"Weather provider returned HTTP {resp.status_code}."
                # Do not retry client 4xx errors
                if 400 <= resp.status_code < 500:
                    return None, last_err, resp.status_code
            except requests.Timeout:
                last_err = "Weather request timed out."
            except requests.RequestException as exc:
                last_err = f"Network error contacting weather provider: {exc.__class__.__name__}."
            if attempt < retries:
                time.sleep(0.5 * (2 ** attempt))
        return None, last_err or "Weather service unavailable.", last_status

    @classmethod
    def get_destination_weather(
        cls, destination: Destination, start_date: str | None = None, end_date: str | None = None
    ) -> dict:
        api_key = getattr(settings, "OPENWEATHER_API_KEY", "").strip().strip('"').strip("'")
        if not api_key:
            return {
                "available": False,
                "source": "unavailable",
                "is_live_forecast": False,
                "destination": destination.name,
                "best_time_to_visit_note": destination.best_time_to_visit or None,
                "message": "OpenWeatherMap API key (OPENWEATHER_API_KEY) is not configured. Live weather forecasts are unavailable.",
                "current": None,
                "forecast": [],
            }

        if destination.latitude is None or destination.longitude is None:
            return {
                "available": False,
                "source": "invalid_coordinates",
                "is_live_forecast": False,
                "destination": destination.name,
                "best_time_to_visit_note": destination.best_time_to_visit or None,
                "message": "Destination coordinates are missing.",
                "current": None,
                "forecast": [],
            }

        try:
            lat = float(destination.latitude)
            lon = float(destination.longitude)
        except (TypeError, ValueError):
            lat, lon = 999.0, 999.0

        if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
            return {
                "available": False,
                "source": "invalid_coordinates",
                "is_live_forecast": False,
                "destination": destination.name,
                "best_time_to_visit_note": destination.best_time_to_visit or None,
                "message": "Destination coordinates are out of valid geographic bounds.",
                "current": None,
                "forecast": [],
            }

        cache_key = f"weather_dest_{destination.id}"
        cached = cache.get(cache_key)
        if cached:
            return cached

        params = {
            "lat": lat,
            "lon": lon,
            "appid": api_key,
            "units": "metric",
        }
        current_data, cur_err, cur_status = cls._request_with_retry(cls.CURRENT_URL, params)
        # If API key itself is invalid (401), skip redundant forecast call with the same invalid key
        if cur_status == 401:
            return {
                "available": False,
                "source": "openweathermap_error",
                "is_live_forecast": False,
                "destination": destination.name,
                "best_time_to_visit_note": destination.best_time_to_visit or None,
                "message": cur_err,
                "current": None,
                "forecast": [],
            }

        forecast_data, fc_err, _ = cls._request_with_retry(cls.FORECAST_URL, params)

        if not current_data and not forecast_data:
            return {
                "available": False,
                "source": "openweathermap_error",
                "is_live_forecast": False,
                "destination": destination.name,
                "best_time_to_visit_note": destination.best_time_to_visit or None,
                "message": cur_err or fc_err or "Weather service unavailable.",
                "current": None,
                "forecast": [],
            }

        daily_forecasts = []
        if forecast_data and isinstance(forecast_data.get("list"), list):
            by_date: dict[str, dict] = {}
            for entry in forecast_data["list"]:
                dt_txt = entry.get("dt_txt", "")
                date_part = dt_txt.split(" ")[0] if " " in dt_txt else dt_txt
                if not date_part:
                    continue
                is_midday = "12:00:00" in dt_txt
                if date_part not in by_date or is_midday:
                    weather_arr = entry.get("weather") or [{}]
                    pop = entry.get("pop")
                    by_date[date_part] = {
                        "date": date_part,
                        "temp_c": entry.get("main", {}).get("temp"),
                        "humidity": entry.get("main", {}).get("humidity"),
                        "wind_speed_ms": entry.get("wind", {}).get("speed"),
                        "precipitation_prob": round(float(pop) * 100) if pop is not None else None,
                        "condition": weather_arr[0].get("main"),
                        "description": weather_arr[0].get("description"),
                        "icon": weather_arr[0].get("icon"),
                    }
            daily_forecasts = list(by_date.values())[:5]

        current_block = None
        if current_data:
            cur_weather = (current_data.get("weather") or [{}])[0]
            current_block = {
                "temp_c": current_data.get("main", {}).get("temp"),
                "feels_like_c": current_data.get("main", {}).get("feels_like"),
                "humidity": current_data.get("main", {}).get("humidity"),
                "wind_speed_ms": current_data.get("wind", {}).get("speed"),
                "rain_1h_mm": current_data.get("rain", {}).get("1h"),
                "condition": cur_weather.get("main"),
                "description": cur_weather.get("description"),
                "icon": cur_weather.get("icon"),
            }

        partial_warning = cur_err or fc_err
        payload = {
            "available": True,
            "source": "openweathermap",
            "is_live_forecast": True,
            "destination": destination.name,
            "best_time_to_visit_note": destination.best_time_to_visit or None,
            "trip_date_coverage_note": (
                "OpenWeatherMap provides live forecasts up to 5 days ahead; dates beyond that window require checking closer to departure."
                if start_date or end_date
                else None
            ),
            "message": partial_warning,
            "current": current_block,
            "forecast": daily_forecasts[:5],
        }
        if current_block and daily_forecasts:
            cache.set(cache_key, payload, timeout=1800)
        elif current_block or daily_forecasts:
            cache.set(cache_key, payload, timeout=300)
        return payload
