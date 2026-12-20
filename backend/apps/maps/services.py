import hashlib
import json
import logging
import math
import re
import threading
import uuid
from urllib.parse import quote, urlparse

import requests
from django.conf import settings
from django.core.cache import cache

from apps.destinations.models import Destination
from .usage import OlaMapsUsageTracker

logger = logging.getLogger(__name__)

_maps_inflight_guard = threading.Lock()
_maps_key_locks: dict[str, threading.Lock] = {}

OLA_MAPS_BASE = "https://api.olamaps.io"
OLA_TOKEN_URL = f"{OLA_MAPS_BASE}/auth/v1/token"
OLA_NEARBY_URL = f"{OLA_MAPS_BASE}/places/v1/nearbysearch/advanced"
OLA_AUTOCOMPLETE_URL = f"{OLA_MAPS_BASE}/places/v1/autocomplete"
OLA_DETAILS_URL = f"{OLA_MAPS_BASE}/places/v1/details"
OLA_PHOTO_URL = f"{OLA_MAPS_BASE}/places/v1/photo"
OLA_GEOCODE_URL = f"{OLA_MAPS_BASE}/places/v1/geocode"
OLA_REVERSE_GEOCODE_URL = f"{OLA_MAPS_BASE}/places/v1/reverse-geocode"
OLA_DIRECTIONS_URL = f"{OLA_MAPS_BASE}/routing/v1/directions"

HOTEL_TYPES = {
    "lodging",
    "hotel",
    "resort",
    "resort_hotel",
    "guest_house",
    "hostel",
    "motel",
    "bed_and_breakfast",
    "inn",
    "campground",
    "cottage",
}
CAFE_TYPES = {"cafe", "coffee_shop", "bakery", "tea_house"}
RESTAURANT_TYPES = {
    "restaurant",
    "food",
    "meal_takeaway",
    "meal_delivery",
    "fast_food",
    "fast_food_restaurant",
    "food_court",
    "dining",
}


def _get_cache_lock(cache_key: str) -> threading.Lock:
    with _maps_inflight_guard:
        lock = _maps_key_locks.get(cache_key)
        if lock is None:
            lock = threading.Lock()
            _maps_key_locks[cache_key] = lock
        return lock


def validate_coordinates(lat, lon) -> tuple[float, float] | None:
    try:
        lat_f = float(lat)
        lon_f = float(lon)
    except (TypeError, ValueError):
        return None
    if not (-90.0 <= lat_f <= 90.0 and -180.0 <= lon_f <= 180.0):
        return None
    return lat_f, lon_f


def decode_encoded_polyline(encoded: str) -> list[list[float]]:
    """Decode an encoded polyline string into [[latitude, longitude], ...] pairs."""
    if not encoded or not isinstance(encoded, str):
        return []
    coordinates: list[list[float]] = []
    index = 0
    lat = 0
    lng = 0
    length = len(encoded)
    while index < length:
        result = 0
        shift = 0
        while index < length:
            b = ord(encoded[index]) - 63
            index += 1
            result |= (b & 0x1F) << shift
            shift += 5
            if b < 0x20:
                break
        lat += ~(result >> 1) if (result & 1) else (result >> 1)

        result = 0
        shift = 0
        while index < length:
            b = ord(encoded[index]) - 63
            index += 1
            result |= (b & 0x1F) << shift
            shift += 5
            if b < 0x20:
                break
        lng += ~(result >> 1) if (result & 1) else (result >> 1)
        coordinates.append([round(lat / 1e5, 6), round(lng / 1e5, 6)])
    return coordinates


def _extract_ola_error_message(resp, fallback_prefix: str) -> str:
    try:
        payload = resp.json()
        if isinstance(payload, dict):
            msg = payload.get("error_message") or payload.get("message")
            if not msg and isinstance(payload.get("error"), dict):
                msg = payload["error"].get("message")
            if not msg and isinstance(payload.get("error"), str):
                msg = payload.get("error")
            if msg:
                msg_str = str(msg)[:180]
                if resp.status_code == 403 and "domain" in msg_str.lower() and "not allowed" in msg_str.lower():
                    return (
                        f"{fallback_prefix}: {msg_str} Server-side Django requests do not send a browser "
                        "Origin/Referer header; configure OLA_MAPS_CLIENT_ID + OLA_MAPS_CLIENT_SECRET (OAuth 2.0) "
                        "or use an Ola Maps API key without browser domain restrictions in backend/.env."
                    )
                return f"{fallback_prefix}: {msg_str}"
    except ValueError:
        pass
    return f"{fallback_prefix} (HTTP {resp.status_code})."


INVALID_TEXT_PLACEHOLDERS = {"na", "n/a", "none", "null", "undefined", "nan", "-"}


def _clean_external_website(raw_url) -> str | None:
    """Return a normalized external http(s) URL, or None for missing/placeholder/relative values."""
    if not isinstance(raw_url, str):
        return None
    cleaned = raw_url.strip()
    if not cleaned or cleaned.lower() in INVALID_TEXT_PLACEHOLDERS:
        return None
    if cleaned.startswith(("/", "#", "?")):
        return None
    lower = cleaned.lower()
    if lower.startswith(("javascript:", "data:", "vbscript:", "mailto:", "tel:")):
        return None
    if re.match(r"^https?://", cleaned, re.IGNORECASE):
        candidate = cleaned
    elif "." in cleaned and not re.search(r"\s", cleaned) and ":" not in cleaned.split("/")[0]:
        candidate = f"https://{cleaned}"
    else:
        return None
    parsed = urlparse(candidate)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc or "." not in parsed.netloc:
        return None
    host = (parsed.hostname or "").lower()
    if host in ("localhost", "127.0.0.1", "0.0.0.0"):
        return None
    return candidate


def _clean_address(*candidates) -> str | None:
    """Return the first non-placeholder address string, or None."""
    for val in candidates:
        if not isinstance(val, str):
            continue
        cleaned = val.strip()
        if not cleaned or cleaned.lower() in INVALID_TEXT_PLACEHOLDERS:
            continue
        return cleaned
    return None


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def _strip_html_tags(raw: str) -> str:
    return re.sub(r"<[^>]+>", " ", raw or "").replace("  ", " ").strip()


class MapsAndPlacesService:
    """Ola Maps REST API integration layer (Places, Geocoding, Photos, and Routing)."""

    OLA_ATTRIBUTION = "Powered by Ola Maps"

    PROFILE_TO_OLA_MODE = {
        "driving": "driving",
        "driving-car": "driving",
        "two_wheeler": "two_wheeler",
        "walking": "walking",
        "foot-walking": "walking",
        "cycling": "cycling",
        "cycling-regular": "cycling",
        "auto": "auto",
    }

    CATEGORY_TO_OLA_TYPES = {
        "all": "tourist_attraction,lodging,restaurant,cafe",
        "attraction": "tourist_attraction",
        "hotel": "lodging",
        "restaurant": "restaurant",
        "cafe": "cafe",
    }

    ALL_CATEGORY_TYPES = ("tourist_attraction", "lodging", "restaurant", "cafe")

    @staticmethod
    def _get_api_key() -> str:
        return (getattr(settings, "OLA_MAPS_API_KEY", "") or "").strip()

    @staticmethod
    def _get_oauth_credentials() -> tuple[str, str]:
        cid = (getattr(settings, "OLA_MAPS_CLIENT_ID", "") or "").strip()
        csec = (getattr(settings, "OLA_MAPS_CLIENT_SECRET", "") or "").strip()
        return cid, csec

    @classmethod
    def _get_oauth_token(cls) -> tuple[str | None, str | None]:
        client_id, client_secret = cls._get_oauth_credentials()
        if not client_id or not client_secret:
            return None, None

        cache_key = f"ola:oauth:{hashlib.sha256(client_id.encode('utf-8')).hexdigest()[:16]}"
        cached_token = cache.get(cache_key)
        if cached_token:
            return str(cached_token), None

        with _get_cache_lock(cache_key):
            cached_after = cache.get(cache_key)
            if cached_after:
                return str(cached_after), None
            try:
                resp = requests.post(
                    OLA_TOKEN_URL,
                    data={
                        "grant_type": "client_credentials",
                        "scope": "openid",
                        "client_id": client_id,
                        "client_secret": client_secret,
                    },
                    headers={"Accept": "application/json"},
                    timeout=10.0,
                )
                if resp.status_code != 200:
                    return None, _extract_ola_error_message(resp, "Ola OAuth token exchange failed")
                payload = resp.json()
                token = (payload.get("access_token") or "").strip()
                if not token:
                    return None, "Ola OAuth token response did not contain access_token."
                expires_in = int(payload.get("expires_in") or 900)
                cache.set(cache_key, token, max(60, expires_in - 60))
                return token, None
            except (requests.RequestException, ValueError) as exc:
                logger.warning("Ola OAuth token exchange error (%s)", exc.__class__.__name__)
                return None, f"Failed to reach Ola OAuth token endpoint ({exc.__class__.__name__})."

    @classmethod
    def _build_auth(cls) -> tuple[dict[str, str], dict[str, str], str | None, str | None]:
        """Return (query_params, extra_headers, err_source, err_message) for Ola Maps server calls."""
        headers = cls._request_headers()
        client_id, client_secret = cls._get_oauth_credentials()
        if client_id and client_secret:
            token, token_err = cls._get_oauth_token()
            if token_err:
                return {}, headers, "ola_oauth_error", token_err
            if token:
                headers["Authorization"] = f"Bearer {token}"
                return {}, headers, None, None

        api_key = cls._get_api_key()
        if api_key:
            return {"api_key": api_key}, headers, None, None

        return (
            {},
            headers,
            "unconfigured",
            "OLA_MAPS_API_KEY (or OLA_MAPS_CLIENT_ID + OLA_MAPS_CLIENT_SECRET) is not configured in backend/.env.",
        )

    @staticmethod
    def _cache_ttl() -> int:
        return min(max(int(getattr(settings, "OLA_MAPS_CACHE_TTL", 7200)), 300), 86400)

    @staticmethod
    def _request_headers() -> dict[str, str]:
        return {
            "X-Request-Id": f"voyageai-{uuid.uuid4()}",
            "Accept": "application/json",
        }

    @classmethod
    def get_map_config(cls) -> dict:
        cid, csec = cls._get_oauth_credentials()
        oauth_present = bool(cid and csec)
        key_present = bool(cls._get_api_key())
        creds_present = oauth_present or key_present
        api_enabled = OlaMapsUsageTracker.is_api_enabled()
        usable = creds_present and api_enabled
        auth_mode = "oauth_client_credentials" if oauth_present else ("api_key" if key_present else "unconfigured")
        style_url = (
            getattr(
                settings,
                "OLA_MAPS_STYLE_URL",
                "https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json",
            )
            or "https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json"
        )
        setup_note = None
        if not creds_present:
            setup_note = (
                "Ola Maps server credentials are not configured in backend/.env. Set an unrestricted OLA_MAPS_API_KEY "
                "(or OLA_MAPS_CLIENT_ID + OLA_MAPS_CLIENT_SECRET) for server-side Places/Geocoding/Directions, and set "
                "VITE_OLA_MAPS_API_KEY in frontend/.env for interactive map rendering."
            )
        elif not api_enabled:
            setup_note = "OLA_MAPS_ENABLE_API is False; external Ola Maps API calls are disabled cleanly."

        return {
            "provider": "ola_maps",
            "auth_mode": auth_mode,
            "style_url": style_url,
            "attribution": cls.OLA_ATTRIBUTION,
            "api_enabled": api_enabled,
            "configured": creds_present,
            "places_configured": usable,
            "geocoding_configured": usable,
            "routes_configured": usable,
            "usage": OlaMapsUsageTracker.get_summary(),
            "setup_note": setup_note,
        }

    @staticmethod
    def get_destination_markers(destination: Destination) -> dict:
        markers = []
        for a in destination.attractions.all():
            coords = validate_coordinates(a.latitude, a.longitude)
            if coords:
                markers.append(
                    {
                        "id": f"attr-{a.id}",
                        "type": "attraction",
                        "name": a.name,
                        "category": a.category,
                        "latitude": coords[0],
                        "longitude": coords[1],
                        "estimated_cost": float(a.estimated_cost),
                        "currency": a.currency,
                        "source": a.source,
                        "data_origin": "database",
                    }
                )
        for h in destination.hotels.all():
            coords = validate_coordinates(h.latitude, h.longitude)
            if coords:
                markers.append(
                    {
                        "id": f"hotel-{h.id}",
                        "type": "hotel",
                        "name": h.name,
                        "category": h.get_category_display(),
                        "latitude": coords[0],
                        "longitude": coords[1],
                        "price_per_night": float(h.price_per_night),
                        "currency": h.currency,
                        "source": h.source,
                        "data_origin": "database",
                    }
                )
        for r in destination.restaurants.all():
            coords = validate_coordinates(r.latitude, r.longitude)
            if coords:
                markers.append(
                    {
                        "id": f"rest-{r.id}",
                        "type": "restaurant",
                        "name": r.name,
                        "category": r.cuisine_type,
                        "latitude": coords[0],
                        "longitude": coords[1],
                        "average_cost": float(r.average_cost),
                        "currency": r.currency,
                        "source": r.source,
                        "data_origin": "database",
                    }
                )
        dest_coords = validate_coordinates(destination.latitude, destination.longitude)
        return {
            "destination": {
                "name": destination.name,
                "slug": destination.slug,
                "latitude": dest_coords[0] if dest_coords else None,
                "longitude": dest_coords[1] if dest_coords else None,
            },
            "markers": markers,
        }

    @classmethod
    def _classify_place_types(cls, types: list[str] | None, fallback_category: str = "all") -> tuple[str, str]:
        type_set = {str(t).strip().lower() for t in (types or []) if t}
        if type_set & HOTEL_TYPES:
            return "hotel", "Hotel"
        if type_set & CAFE_TYPES:
            return "cafe", "Cafe"
        if type_set & RESTAURANT_TYPES:
            return "restaurant", "Restaurant"
        if fallback_category in {"hotel", "cafe", "restaurant"}:
            return fallback_category, fallback_category.capitalize()
        primary = next(
            (t for t in (types or []) if t and t.lower() not in {"point_of_interest", "establishment", "venue"}),
            "",
        )
        return "attraction", (primary.replace("_", " ").title() if primary else "Attraction")

    @classmethod
    def _normalize_ola_nearby_item(cls, raw: dict, requested_category: str = "all") -> dict | None:
        place_id = (raw.get("place_id") or raw.get("id") or "").strip()
        if not place_id:
            return None

        geom = raw.get("geometry") or {}
        loc = geom.get("location") or raw.get("location") or {}
        coords = validate_coordinates(loc.get("lat") or loc.get("latitude"), loc.get("lng") or loc.get("longitude"))
        if not coords:
            return None

        name = (raw.get("name") or raw.get("structured_formatting", {}).get("main_text") or "").strip()
        if not name:
            desc = (raw.get("description") or "").strip()
            name = desc.split(",")[0].strip() if desc else ""
        if not name:
            return None

        raw_types = raw.get("types") or []
        norm_type, norm_cat = cls._classify_place_types(raw_types, fallback_category=requested_category)
        address = _clean_address(
            raw.get("formatted_address"),
            raw.get("vicinity"),
            raw.get("address"),
            (raw.get("structured_formatting") or {}).get("secondary_text"),
            raw.get("description"),
        )

        photo_ref = None
        photos = raw.get("photos") or raw.get("photo_references") or []
        if isinstance(photos, list) and photos:
            first = photos[0]
            if isinstance(first, dict):
                photo_ref = (first.get("photo_reference") or first.get("reference") or "").strip() or None
            elif isinstance(first, str):
                photo_ref = first.strip() or None

        metadata = {}
        distance_val = raw.get("distance_meters") if raw.get("distance_meters") is not None else raw.get("distance")
        if distance_val is not None:
            metadata["distance_meters"] = str(distance_val)
        if raw.get("opening_hours") and isinstance(raw["opening_hours"], dict):
            if "open_now" in raw["opening_hours"]:
                metadata["open_now"] = "Open" if raw["opening_hours"]["open_now"] else "Closed"

        raw_rating = raw.get("rating")
        parsed_rating = None
        if raw_rating is not None:
            try:
                f_rating = float(raw_rating)
                if f_rating > 0:
                    parsed_rating = f_rating
            except (TypeError, ValueError):
                parsed_rating = None

        raw_rating_count = raw.get("user_ratings_total")
        parsed_rating_count = None
        if raw_rating_count is not None:
            try:
                i_count = int(raw_rating_count)
                if i_count > 0:
                    parsed_rating_count = i_count
            except (TypeError, ValueError):
                parsed_rating_count = None

        return {
            "id": f"ola-{place_id}",
            "place_id": place_id,
            "type": norm_type,
            "name": name,
            "category": norm_cat,
            "address": address,
            "latitude": coords[0],
            "longitude": coords[1],
            "rating": parsed_rating,
            "user_rating_count": parsed_rating_count,
            "photo_url": f"/api/v1/maps/places/photo/?photo_reference={quote(photo_ref)}" if photo_ref else None,
            "metadata": metadata,
            "source": "ola_places",
            "data_origin": "external_live",
        }

    @classmethod
    def fetch_nearby_places(
        cls,
        destination: Destination,
        category: str = "all",
        radius: int = 5000,
        max_results: int = 20,
    ) -> dict:
        return cls.fetch_nearby_places_by_coordinates(
            latitude=destination.latitude,
            longitude=destination.longitude,
            category=category,
            radius=radius,
            max_results=max_results,
            cache_scope=destination.slug,
        )

    @classmethod
    def fetch_nearby_places_by_coordinates(
        cls,
        latitude,
        longitude,
        category: str = "all",
        radius: int = 5000,
        max_results: int = 20,
        cache_scope: str | None = None,
    ) -> dict:
        cat = (category or "all").strip().lower()
        if cat not in cls.CATEGORY_TO_OLA_TYPES:
            cat = "all"
        safe_radius = min(max(int(radius), 500), 50000)
        safe_limit = min(max(int(max_results), 1), 40)

        dest_coords = validate_coordinates(latitude, longitude)
        if not dest_coords:
            return {
                "available": False,
                "source": "invalid_coordinates",
                "data_origin": "external_live",
                "attribution": cls.OLA_ATTRIBUTION,
                "category": cat,
                "radius_meters": safe_radius,
                "cached": False,
                "count": 0,
                "category_counts": {"attraction": 0, "hotel": 0, "restaurant": 0, "cafe": 0},
                "duplicates_removed": 0,
                "results": [],
                "message": "Coordinates are invalid or missing.",
            }

        scope_key = cache_scope or f"coords:{dest_coords[0]:.4f},{dest_coords[1]:.4f}"
        cache_key = f"ola:nearby:{scope_key}:{cat}:{safe_radius}:{safe_limit}"
        cached = cache.get(cache_key)
        if cached is not None:
            return {**cached, "cached": True}

        auth_params, auth_headers, auth_err_source, auth_err_msg = cls._build_auth()
        if auth_err_source:
            return {
                "available": False,
                "source": auth_err_source,
                "data_origin": "external_live",
                "attribution": cls.OLA_ATTRIBUTION,
                "category": cat,
                "radius_meters": safe_radius,
                "cached": False,
                "count": 0,
                "category_counts": {"attraction": 0, "hotel": 0, "restaurant": 0, "cafe": 0},
                "duplicates_removed": 0,
                "results": [],
                "message": auth_err_msg,
            }

        allowed, limit_source, limit_msg = OlaMapsUsageTracker.check_allowed("nearby_search")
        if not allowed:
            return {
                "available": False,
                "source": limit_source,
                "data_origin": "external_live",
                "attribution": cls.OLA_ATTRIBUTION,
                "category": cat,
                "radius_meters": safe_radius,
                "cached": False,
                "count": 0,
                "category_counts": {"attraction": 0, "hotel": 0, "restaurant": 0, "cafe": 0},
                "duplicates_removed": 0,
                "results": [],
                "message": limit_msg,
            }

        with _get_cache_lock(cache_key):
            cached_after_lock = cache.get(cache_key)
            if cached_after_lock is not None:
                return {**cached_after_lock, "cached": True}

            collected_raw: list[dict] = []
            calls_made = 0
            partial_errors: list[str] = []
            dropped_missing_coords = 0
            type_queries = list(cls.ALL_CATEGORY_TYPES) if cat == "all" else [cls.CATEGORY_TO_OLA_TYPES[cat]]
            per_type_limit = (
                max(5, min(10, (safe_limit + len(type_queries) - 1) // len(type_queries)))
                if cat == "all"
                else safe_limit
            )
            try:
                for query_type in type_queries:
                    params = {
                        "layers": "venue",
                        "types": query_type,
                        "location": f"{dest_coords[0]},{dest_coords[1]}",
                        "radius": safe_radius,
                        "withCentroid": "true",
                        "limit": per_type_limit,
                        **auth_params,
                    }
                    calls_made += 1
                    resp = requests.get(
                        OLA_NEARBY_URL,
                        params=params,
                        headers=auth_headers,
                        timeout=12.0,
                    )
                    if resp.status_code in (401, 403):
                        OlaMapsUsageTracker.increment("nearby_search", calls_made)
                        return {
                            "available": False,
                            "source": "ola_places_error",
                            "data_origin": "external_live",
                            "attribution": cls.OLA_ATTRIBUTION,
                            "category": cat,
                            "radius_meters": safe_radius,
                            "cached": False,
                            "count": 0,
                            "category_counts": {"attraction": 0, "hotel": 0, "restaurant": 0, "cafe": 0},
                            "duplicates_removed": 0,
                            "results": [],
                            "message": _extract_ola_error_message(resp, "Ola Places Nearby authorization failed"),
                        }
                    if resp.status_code == 429:
                        OlaMapsUsageTracker.increment("nearby_search", calls_made)
                        return {
                            "available": False,
                            "source": "ola_places_rate_limited",
                            "data_origin": "external_live",
                            "attribution": cls.OLA_ATTRIBUTION,
                            "category": cat,
                            "radius_meters": safe_radius,
                            "cached": False,
                            "count": 0,
                            "category_counts": {"attraction": 0, "hotel": 0, "restaurant": 0, "cafe": 0},
                            "duplicates_removed": 0,
                            "results": [],
                            "message": _extract_ola_error_message(resp, "Ola Maps Places API quota or rate limit exceeded"),
                        }
                    if resp.status_code != 200:
                        err_msg = _extract_ola_error_message(resp, f"Ola Places Nearby Search ({query_type}) error")
                        if len(type_queries) == 1:
                            OlaMapsUsageTracker.increment("nearby_search", calls_made)
                            return {
                                "available": False,
                                "source": "ola_places_error",
                                "data_origin": "external_live",
                                "attribution": cls.OLA_ATTRIBUTION,
                                "category": cat,
                                "radius_meters": safe_radius,
                                "cached": False,
                                "count": 0,
                                "category_counts": {"attraction": 0, "hotel": 0, "restaurant": 0, "cafe": 0},
                                "duplicates_removed": 0,
                                "results": [],
                                "message": err_msg,
                            }
                        partial_errors.append(query_type)
                        logger.warning("Ola Places partial failure for type=%s (HTTP %s)", query_type, resp.status_code)
                        continue

                    data = resp.json()
                    raw_items = data.get("predictions") or data.get("results") or []
                    if isinstance(raw_items, list):
                        collected_raw.extend(raw_items)
            except (requests.RequestException, ValueError) as exc:
                if calls_made:
                    OlaMapsUsageTracker.increment("nearby_search", calls_made)
                logger.warning("Ola Places nearby search failed (%s)", exc.__class__.__name__)
                return {
                    "available": False,
                    "source": "ola_places_error",
                    "data_origin": "external_live",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "category": cat,
                    "radius_meters": safe_radius,
                    "cached": False,
                    "count": 0,
                    "category_counts": {"attraction": 0, "hotel": 0, "restaurant": 0, "cafe": 0},
                    "duplicates_removed": 0,
                    "results": [],
                    "message": f"Failed to reach Ola Maps Nearby Search ({exc.__class__.__name__}).",
                }

            OlaMapsUsageTracker.increment("nearby_search", calls_made)

            if partial_errors and len(partial_errors) == len(type_queries):
                return {
                    "available": False,
                    "source": "ola_places_error",
                    "data_origin": "external_live",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "category": cat,
                    "radius_meters": safe_radius,
                    "cached": False,
                    "count": 0,
                    "category_counts": {"attraction": 0, "hotel": 0, "restaurant": 0, "cafe": 0},
                    "duplicates_removed": 0,
                    "results": [],
                    "message": f"Ola Places Nearby Search failed for requested categories ({', '.join(partial_errors)}).",
                }

            seen_place_ids: set[str] = set()
            seen_name_coords: set[tuple[str, float, float]] = set()
            deduped: list[dict] = []
            duplicates_removed = 0

            for raw in collected_raw:
                item = cls._normalize_ola_nearby_item(raw, requested_category=cat)
                if not item:
                    dropped_missing_coords += 1
                    continue
                if item["place_id"] in seen_place_ids:
                    duplicates_removed += 1
                    continue
                name_coord_key = (
                    item["name"].lower(),
                    round(item["latitude"], 4),
                    round(item["longitude"], 4),
                )
                if name_coord_key in seen_name_coords:
                    duplicates_removed += 1
                    continue
                seen_place_ids.add(item["place_id"])
                seen_name_coords.add(name_coord_key)
                deduped.append(item)
                if len(deduped) >= safe_limit:
                    break

            category_counts = {"attraction": 0, "hotel": 0, "restaurant": 0, "cafe": 0}
            for item in deduped:
                if item["type"] in category_counts:
                    category_counts[item["type"]] += 1

            status_message = None
            if partial_errors:
                status_message = f"Some Ola categories were unavailable ({', '.join(partial_errors)})."
            elif not deduped and dropped_missing_coords > 0:
                status_message = (
                    f"Ola Maps returned {dropped_missing_coords} place record(s) without usable coordinates."
                )

            result = {
                "available": True,
                "source": "ola_places",
                "data_origin": "external_live",
                "attribution": cls.OLA_ATTRIBUTION,
                "category": cat,
                "radius_meters": safe_radius,
                "cached": False,
                "count": len(deduped),
                "category_counts": category_counts,
                "duplicates_removed": duplicates_removed,
                "results": deduped,
                "message": status_message,
            }
            if not partial_errors:
                cache.set(cache_key, result, cls._cache_ttl())
            return result

    @classmethod
    def autocomplete_places(
        cls,
        query: str,
        lat=None,
        lon=None,
        radius: int = 50000,
    ) -> dict:
        cleaned = (query or "").strip()
        if len(cleaned) < 2:
            return {
                "available": False,
                "source": "validation_error",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": [],
                "message": "Autocomplete query must be at least 2 characters.",
            }

        coords = validate_coordinates(lat, lon) if lat is not None and lon is not None else None
        bias_tag = f"{coords[0]:.3f},{coords[1]:.3f}:{int(radius)}" if coords else "global"
        cache_key = f"ola:ac:{hashlib.sha256(f'{cleaned.lower()}|{bias_tag}'.encode('utf-8')).hexdigest()[:24]}"
        cached = cache.get(cache_key)
        if cached is not None:
            return {**cached, "cached": True}

        auth_params, auth_headers, auth_err_source, auth_err_msg = cls._build_auth()
        if auth_err_source:
            return {
                "available": False,
                "source": auth_err_source,
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": [],
                "message": auth_err_msg,
            }

        allowed, limit_source, limit_msg = OlaMapsUsageTracker.check_allowed("autocomplete")
        if not allowed:
            return {
                "available": False,
                "source": limit_source,
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": [],
                "message": limit_msg,
            }

        params: dict = {"input": cleaned, **auth_params}
        if coords:
            params["location"] = f"{coords[0]},{coords[1]}"
            params["radius"] = min(max(int(radius), 500), 100000)

        try:
            resp = requests.get(
                OLA_AUTOCOMPLETE_URL,
                params=params,
                headers=auth_headers,
                timeout=8.0,
            )
            OlaMapsUsageTracker.increment("autocomplete")
            if resp.status_code == 429:
                return {
                    "available": False,
                    "source": "ola_places_rate_limited",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "results": [],
                    "message": _extract_ola_error_message(resp, "Ola Places Autocomplete quota exceeded"),
                }
            if resp.status_code != 200:
                return {
                    "available": False,
                    "source": "ola_places_error",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "results": [],
                    "message": _extract_ola_error_message(resp, "Ola Places Autocomplete error"),
                }
            data = resp.json()
            raw_list = data.get("predictions") or data.get("results") or []
            items = []
            for pred in raw_list:
                place_id = (pred.get("place_id") or "").strip()
                desc = (pred.get("description") or "").strip()
                structured = pred.get("structured_formatting") or {}
                main_text = (structured.get("main_text") or desc.split(",")[0] or "").strip()
                secondary_text = (structured.get("secondary_text") or "").strip()
                geom_loc = (pred.get("geometry") or {}).get("location") or {}
                p_coords = validate_coordinates(geom_loc.get("lat"), geom_loc.get("lng"))
                if not place_id or not (main_text or desc):
                    continue
                items.append(
                    {
                        "place_id": place_id,
                        "main_text": main_text or desc,
                        "secondary_text": secondary_text,
                        "description": desc or main_text,
                        "latitude": p_coords[0] if p_coords else None,
                        "longitude": p_coords[1] if p_coords else None,
                        "types": pred.get("types") or [],
                        "source": "ola_places",
                    }
                )
            res = {
                "available": True,
                "source": "ola_places",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": items,
                "message": None,
            }
            cache.set(cache_key, res, min(cls._cache_ttl(), 3600))
            return res
        except (requests.RequestException, ValueError) as exc:
            logger.warning("Ola Places autocomplete error (%s)", exc.__class__.__name__)
            return {
                "available": False,
                "source": "ola_places_error",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": [],
                "message": f"Network error contacting Ola Places Autocomplete ({exc.__class__.__name__}).",
            }

    @classmethod
    def get_place_details(cls, place_id: str) -> dict:
        cleaned_id = (place_id or "").strip()
        if not cleaned_id or not re.fullmatch(r"[A-Za-z0-9_.:-]{4,200}", cleaned_id):
            return {
                "available": False,
                "source": "validation_error",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": None,
                "message": "Invalid Ola Place ID.",
            }

        cache_key = f"ola:details:{cleaned_id}"
        cached = cache.get(cache_key)
        if cached is not None:
            return {**cached, "cached": True}

        auth_params, auth_headers, auth_err_source, auth_err_msg = cls._build_auth()
        if auth_err_source:
            return {
                "available": False,
                "source": auth_err_source,
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": None,
                "message": auth_err_msg,
            }

        allowed, limit_source, limit_msg = OlaMapsUsageTracker.check_allowed("place_details")
        if not allowed:
            return {
                "available": False,
                "source": limit_source,
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": None,
                "message": limit_msg,
            }

        try:
            resp = requests.get(
                OLA_DETAILS_URL,
                params={"place_id": cleaned_id, **auth_params},
                headers=auth_headers,
                timeout=10.0,
            )
            OlaMapsUsageTracker.increment("place_details")
            if resp.status_code == 429:
                return {
                    "available": False,
                    "source": "ola_places_rate_limited",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "result": None,
                    "message": _extract_ola_error_message(resp, "Ola Place Details quota exceeded"),
                }
            if resp.status_code != 200:
                return {
                    "available": False,
                    "source": "ola_places_error",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "result": None,
                    "message": _extract_ola_error_message(resp, "Ola Place Details error"),
                }

            payload = resp.json()
            raw = payload.get("result") or payload
            if not isinstance(raw, dict) or not (raw.get("place_id") or raw.get("name")):
                return {
                    "available": False,
                    "source": "ola_places_error",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "result": None,
                    "message": "Place details not found.",
                }

            loc = (raw.get("geometry") or {}).get("location") or {}
            coords = validate_coordinates(loc.get("lat"), loc.get("lng"))
            types = raw.get("types") or []
            norm_type, norm_cat = cls._classify_place_types(types)

            opening_hours = []
            oh_raw = raw.get("opening_hours") or {}
            if isinstance(oh_raw, dict):
                opening_hours = oh_raw.get("weekday_text") or []

            photo_urls = []
            for p in (raw.get("photos") or raw.get("photo_references") or [])[:5]:
                ref = p.get("photo_reference") if isinstance(p, dict) else (p if isinstance(p, str) else None)
                if ref:
                    photo_urls.append(str(ref).strip())

            detail = {
                "place_id": raw.get("place_id") or cleaned_id,
                "name": raw.get("name") or "",
                "type": norm_type,
                "category": norm_cat,
                "formatted_address": _clean_address(
                    raw.get("formatted_address"),
                    raw.get("vicinity"),
                    raw.get("address"),
                    raw.get("description"),
                )
                or "",
                "latitude": coords[0] if coords else None,
                "longitude": coords[1] if coords else None,
                "rating": (
                    float(raw["rating"])
                    if raw.get("rating") is not None and float(raw["rating"]) > 0
                    else None
                ),
                "user_rating_count": (
                    int(raw["user_ratings_total"])
                    if raw.get("user_ratings_total") is not None and int(raw["user_ratings_total"]) > 0
                    else None
                ),
                "phone": _clean_address(raw.get("formatted_phone_number"), raw.get("phone_number")),
                "website": _clean_external_website(raw.get("website")),
                "opening_hours": opening_hours,
                "photo_urls": photo_urls,
                "source": "ola_places",
            }
            res = {
                "available": True,
                "source": "ola_places",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": detail,
                "message": None,
            }
            cache.set(cache_key, res, cls._cache_ttl())
            return res
        except (requests.RequestException, ValueError) as exc:
            logger.warning("Ola Place Details error (%s)", exc.__class__.__name__)
            return {
                "available": False,
                "source": "ola_places_error",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": None,
                "message": f"Network error contacting Ola Place Details ({exc.__class__.__name__}).",
            }

    @classmethod
    def fetch_place_photo(cls, photo_reference: str, max_width_px: int = 600) -> tuple[bytes | None, str | None, str | None]:
        cleaned = (photo_reference or "").strip()
        if (
            not cleaned
            or "://" in cleaned
            or ".." in cleaned
            or not re.fullmatch(r"[A-Za-z0-9_.:/-]{4,500}", cleaned)
        ):
            return None, None, "Invalid Ola place photo reference."

        auth_params, auth_headers, auth_err_source, auth_err_msg = cls._build_auth()
        if auth_err_source:
            return None, None, auth_err_msg

        allowed, _, limit_msg = OlaMapsUsageTracker.check_allowed("place_photo")
        if not allowed:
            return None, None, limit_msg

        safe_width = min(max(int(max_width_px), 100), 1600)
        try:
            photo_headers = {"X-Request-Id": f"voyageai-{uuid.uuid4()}"}
            if "Authorization" in auth_headers:
                photo_headers["Authorization"] = auth_headers["Authorization"]
            resp = requests.get(
                OLA_PHOTO_URL,
                params={"photo_reference": cleaned, "max_width_px": safe_width, **auth_params},
                headers=photo_headers,
                allow_redirects=True,
                timeout=10.0,
            )
            OlaMapsUsageTracker.increment("place_photo")
            if resp.status_code != 200:
                return None, None, f"Ola Place Photo returned HTTP {resp.status_code}."
            ctype = resp.headers.get("Content-Type") or "image/jpeg"
            return resp.content, ctype, None
        except requests.RequestException as exc:
            logger.warning("Ola Place Photo proxy error (%s)", exc.__class__.__name__)
            return None, None, f"Unable to fetch Ola Place Photo ({exc.__class__.__name__})."

    @classmethod
    def geocode_forward(cls, query: str, limit: int = 5) -> dict:
        cleaned = (query or "").strip()
        if len(cleaned) < 2:
            return {
                "available": False,
                "source": "validation_error",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": [],
                "message": "Search query must be at least 2 characters.",
            }

        safe_limit = min(max(int(limit), 1), 10)
        cache_key = f"ola:geo:fwd:{hashlib.sha256(cleaned.lower().encode('utf-8')).hexdigest()[:24]}:{safe_limit}"
        cached = cache.get(cache_key)
        if cached is not None:
            return {**cached, "cached": True}

        auth_params, auth_headers, auth_err_source, auth_err_msg = cls._build_auth()
        if auth_err_source:
            return {
                "available": False,
                "source": auth_err_source,
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": [],
                "message": auth_err_msg,
            }

        allowed, limit_source, limit_msg = OlaMapsUsageTracker.check_allowed("geocoding")
        if not allowed:
            return {
                "available": False,
                "source": limit_source,
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": [],
                "message": limit_msg,
            }

        try:
            resp = requests.get(
                OLA_GEOCODE_URL,
                params={"address": cleaned, **auth_params},
                headers=auth_headers,
                timeout=8.0,
            )
            OlaMapsUsageTracker.increment("geocoding")
            if resp.status_code == 429:
                return {
                    "available": False,
                    "source": "ola_geocoding_rate_limited",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "results": [],
                    "message": _extract_ola_error_message(resp, "Ola Geocoding API quota exceeded"),
                }
            if resp.status_code != 200:
                return {
                    "available": False,
                    "source": "ola_geocoding_error",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "results": [],
                    "message": _extract_ola_error_message(resp, "Ola Geocoding API error"),
                }

            payload = resp.json()
            status_val = str(payload.get("status", "ok")).lower()
            raw_list = payload.get("geocodingResults") or payload.get("results") or []
            if status_val == "zero_results" or not raw_list:
                return {
                    "available": True,
                    "source": "ola_geocoding",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "results": [],
                    "message": None,
                }

            results = []
            for item in raw_list[:safe_limit]:
                loc = (item.get("geometry") or {}).get("location") or {}
                coords = validate_coordinates(loc.get("lat"), loc.get("lng"))
                if not coords:
                    continue
                addr_map = {}
                for comp in item.get("address_components") or []:
                    for t in comp.get("types") or []:
                        if t not in addr_map:
                            addr_map[t] = comp.get("long_name") or comp.get("short_name") or ""
                formatted = item.get("formatted_address") or item.get("name") or cleaned
                results.append(
                    {
                        "place_id": item.get("place_id") or f"{coords[0]},{coords[1]}",
                        "display_name": formatted,
                        "name": (item.get("name") or formatted.split(",")[0]).strip(),
                        "type": (item.get("types") or ["place"])[0],
                        "category": "Geocoding",
                        "latitude": coords[0],
                        "longitude": coords[1],
                        "address": addr_map,
                        "source": "ola_geocoding",
                    }
                )

            out = {
                "available": True,
                "source": "ola_geocoding",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": results,
                "message": None,
            }
            cache.set(cache_key, out, cls._cache_ttl())
            return out
        except (requests.RequestException, ValueError) as exc:
            logger.warning("Ola Geocoding forward lookup failed (%s)", exc.__class__.__name__)
            return {
                "available": False,
                "source": "ola_geocoding_error",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "results": [],
                "message": f"Failed to reach Ola Geocoding API ({exc.__class__.__name__}).",
            }

    @classmethod
    def geocode_reverse(cls, lat, lon) -> dict:
        coords = validate_coordinates(lat, lon)
        if not coords:
            return {
                "available": False,
                "source": "invalid_coordinates",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": None,
                "message": "Invalid latitude or longitude.",
            }

        cache_key = f"ola:geo:rev:{coords[0]:.5f}:{coords[1]:.5f}"
        cached = cache.get(cache_key)
        if cached is not None:
            return {**cached, "cached": True}

        auth_params, auth_headers, auth_err_source, auth_err_msg = cls._build_auth()
        if auth_err_source:
            return {
                "available": False,
                "source": auth_err_source,
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": None,
                "message": auth_err_msg,
            }

        allowed, limit_source, limit_msg = OlaMapsUsageTracker.check_allowed("geocoding")
        if not allowed:
            return {
                "available": False,
                "source": limit_source,
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": None,
                "message": limit_msg,
            }

        try:
            resp = requests.get(
                OLA_REVERSE_GEOCODE_URL,
                params={"latlng": f"{coords[0]},{coords[1]}", **auth_params},
                headers=auth_headers,
                timeout=8.0,
            )
            OlaMapsUsageTracker.increment("geocoding")
            if resp.status_code == 429:
                return {
                    "available": False,
                    "source": "ola_geocoding_rate_limited",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "result": None,
                    "message": _extract_ola_error_message(resp, "Ola Reverse Geocoding quota exceeded"),
                }
            if resp.status_code != 200:
                return {
                    "available": False,
                    "source": "ola_geocoding_error",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "result": None,
                    "message": _extract_ola_error_message(resp, "Ola Reverse Geocoding error"),
                }

            payload = resp.json()
            raw_list = payload.get("results") or payload.get("geocodingResults") or []
            if not raw_list:
                return {
                    "available": False,
                    "source": "ola_geocoding_empty",
                    "attribution": cls.OLA_ATTRIBUTION,
                    "cached": False,
                    "result": None,
                    "message": "No address found for this location.",
                }
            first = raw_list[0]
            addr_map = {}
            for comp in first.get("address_components") or []:
                for t in comp.get("types") or []:
                    if t not in addr_map:
                        addr_map[t] = comp.get("long_name") or comp.get("short_name") or ""
            out = {
                "available": True,
                "source": "ola_geocoding",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": {
                    "place_id": first.get("place_id") or "",
                    "display_name": first.get("formatted_address") or first.get("name") or "",
                    "latitude": coords[0],
                    "longitude": coords[1],
                    "address": addr_map,
                },
                "message": None,
            }
            cache.set(cache_key, out, cls._cache_ttl())
            return out
        except (requests.RequestException, ValueError) as exc:
            logger.warning("Ola reverse geocoding error (%s)", exc.__class__.__name__)
            return {
                "available": False,
                "source": "ola_geocoding_error",
                "attribution": cls.OLA_ATTRIBUTION,
                "cached": False,
                "result": None,
                "message": f"Failed to reach Ola Reverse Geocoding API ({exc.__class__.__name__}).",
            }

    @classmethod
    def _parse_route_object(cls, route_obj: dict) -> dict:
        encoded_poly = (
            route_obj.get("overview_polyline")
            if isinstance(route_obj.get("overview_polyline"), str)
            else (route_obj.get("overview_polyline") or {}).get("points")
            or (route_obj.get("polyline") or {}).get("encodedPolyline")
            or ""
        )
        route_geometry = decode_encoded_polyline(encoded_poly)

        total_dist_m = 0.0
        total_dur_s = 0.0
        segments = []
        for leg in route_obj.get("legs") or []:
            leg_dist = float(leg.get("distance") or leg.get("distanceMeters") or 0.0)
            leg_dur = float(leg.get("duration") or 0.0)
            total_dist_m += leg_dist
            total_dur_s += leg_dur

            steps = []
            for st in leg.get("steps") or []:
                instr = _strip_html_tags(
                    st.get("instruction")
                    or st.get("instructions")
                    or st.get("html_instructions")
                    or ""
                )
                if not instr:
                    continue
                steps.append(
                    {
                        "instruction": instr,
                        "maneuver": st.get("maneuver") or "",
                        "distance_meters": round(float(st.get("distance") or 0.0), 1),
                        "duration_seconds": round(float(st.get("duration") or 0.0), 1),
                    }
                )
            segments.append(
                {
                    "distance_km": round(leg_dist / 1000.0, 2),
                    "duration_minutes": round(leg_dur / 60.0, 1),
                    "steps": steps,
                }
            )

        if total_dist_m == 0.0 and route_obj.get("distance") is not None:
            total_dist_m = float(route_obj["distance"])
        if total_dur_s == 0.0 and route_obj.get("duration") is not None:
            total_dur_s = float(route_obj["duration"])

        return {
            "description": route_obj.get("summary") or "",
            "distance_meters": round(total_dist_m, 1),
            "distance_km": round(total_dist_m / 1000.0, 2),
            "duration_seconds": round(total_dur_s, 1),
            "duration_minutes": round(total_dur_s / 60.0, 1),
            "encoded_polyline": encoded_poly,
            "geometry": route_geometry,
            "segments": segments,
        }

    @classmethod
    def calculate_route(
        cls,
        coordinates: list[tuple[float, float]],
        profile: str = "driving",
        compute_alternatives: bool = False,
    ) -> dict:
        if len(coordinates) < 2:
            return {
                "available": False,
                "source": "insufficient_waypoints",
                "profile": profile,
                "geometry": [],
                "message": "At least 2 valid coordinate pairs are required to compute directions.",
            }

        ola_mode = cls.PROFILE_TO_OLA_MODE.get(profile)
        if not ola_mode:
            return {
                "available": False,
                "source": "unsupported_travel_mode",
                "profile": profile,
                "geometry": [],
                "message": f"Travel mode '{profile}' is not supported by Ola Maps Directions.",
            }

        validated: list[tuple[float, float]] = []
        for lat, lon in coordinates:
            coords = validate_coordinates(lat, lon)
            if not coords:
                return {
                    "available": False,
                    "source": "invalid_coordinates",
                    "profile": ola_mode,
                    "geometry": [],
                    "message": "One or more route waypoints contain invalid coordinates.",
                }
            validated.append(coords)

        if len(validated) == 2 and _haversine_meters(
            validated[0][0], validated[0][1], validated[1][0], validated[1][1]
        ) < 20.0:
            return {
                "available": False,
                "source": "same_location",
                "profile": profile,
                "travel_mode": ola_mode,
                "geometry": [],
                "message": "Origin and destination are the same location. Select two distinct places.",
            }

        coord_sig = "|".join(f"{lat:.5f},{lon:.5f}" for lat, lon in validated)
        alt_flag = "1" if compute_alternatives and len(validated) == 2 else "0"
        cache_key = f"ola:route:{ola_mode}:{alt_flag}:{hashlib.sha256(coord_sig.encode('utf-8')).hexdigest()[:24]}"
        cached = cache.get(cache_key)
        if cached is not None:
            if cached.get("available") and (
                (cached.get("distance_meters") or 0) <= 0 or (cached.get("duration_seconds") or 0) <= 0
            ):
                cache.delete(cache_key)
            else:
                return {**cached, "cached": True}

        auth_params, auth_headers, auth_err_source, auth_err_msg = cls._build_auth()
        if auth_err_source:
            return {
                "available": False,
                "source": auth_err_source,
                "profile": profile,
                "travel_mode": ola_mode,
                "geometry": [],
                "message": auth_err_msg,
            }

        allowed, limit_source, limit_msg = OlaMapsUsageTracker.check_allowed("directions")
        if not allowed:
            return {
                "available": False,
                "source": limit_source,
                "profile": profile,
                "travel_mode": ola_mode,
                "geometry": [],
                "message": limit_msg,
            }

        params: dict = {
            "origin": f"{validated[0][0]},{validated[0][1]}",
            "destination": f"{validated[-1][0]},{validated[-1][1]}",
            "mode": ola_mode,
            "alternatives": "true" if (compute_alternatives and len(validated) == 2) else "false",
            "steps": "true",
            "overview": "full",
            **auth_params,
        }
        if len(validated) > 2:
            params["waypoints"] = "|".join(f"{lat},{lon}" for lat, lon in validated[1:-1])

        try:
            resp = requests.post(
                OLA_DIRECTIONS_URL,
                params=params,
                headers=auth_headers,
                timeout=15.0,
            )
            OlaMapsUsageTracker.increment("directions")
            if resp.status_code in (400, 422):
                err_msg = _extract_ola_error_message(resp, f"Ola Maps Directions rejected mode '{ola_mode}'")
                src = "unsupported_travel_mode" if ola_mode in ("walking", "cycling") or "mode" in err_msg.lower() else "ola_routes_error"
                return {
                    "available": False,
                    "source": src,
                    "profile": profile,
                    "travel_mode": ola_mode,
                    "geometry": [],
                    "message": err_msg,
                }
            if resp.status_code in (401, 403):
                return {
                    "available": False,
                    "source": "ola_routes_error",
                    "profile": profile,
                    "travel_mode": ola_mode,
                    "geometry": [],
                    "message": _extract_ola_error_message(resp, "Ola Maps Directions authorization failed"),
                }
            if resp.status_code == 429:
                return {
                    "available": False,
                    "source": "ola_routes_rate_limited",
                    "profile": profile,
                    "travel_mode": ola_mode,
                    "geometry": [],
                    "message": _extract_ola_error_message(resp, "Ola Maps Directions quota or rate limit exceeded"),
                }
            if resp.status_code != 200:
                return {
                    "available": False,
                    "source": "ola_routes_error",
                    "profile": profile,
                    "travel_mode": ola_mode,
                    "geometry": [],
                    "message": _extract_ola_error_message(resp, "Ola Maps Directions API error"),
                }

            payload = resp.json()
            routes = payload.get("routes") or []
            if not routes:
                return {
                    "available": False,
                    "source": "ola_routes_empty",
                    "profile": profile,
                    "travel_mode": ola_mode,
                    "geometry": [],
                    "message": f"Ola Maps Directions did not return a route for mode '{ola_mode}'.",
                }

            primary = cls._parse_route_object(routes[0])
            if primary["distance_meters"] <= 0 or primary["duration_seconds"] <= 0:
                return {
                    "available": False,
                    "source": "invalid_route_response",
                    "profile": profile,
                    "travel_mode": ola_mode,
                    "geometry": [],
                    "message": "Ola Maps Directions returned a zero-distance or zero-duration route for these distinct locations.",
                }

            alternatives = [
                {"index": idx, **cls._parse_route_object(alt_obj)}
                for idx, alt_obj in enumerate(routes[1:], start=1)
            ]

            result = {
                "available": True,
                "source": "ola_routes",
                "attribution": cls.OLA_ATTRIBUTION,
                "profile": profile,
                "travel_mode": ola_mode,
                "cached": False,
                **primary,
                "alternative_routes": alternatives,
            }
            cache.set(cache_key, result, min(cls._cache_ttl(), 3600))
            return result
        except (requests.RequestException, ValueError) as exc:
            logger.warning("Ola Maps Directions request error (%s)", exc.__class__.__name__)
            return {
                "available": False,
                "source": "ola_routes_error",
                "profile": profile,
                "travel_mode": ola_mode,
                "geometry": [],
                "message": f"Unable to calculate route via Ola Maps Directions ({exc.__class__.__name__}).",
            }
