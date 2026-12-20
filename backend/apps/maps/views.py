from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.destinations.models import Destination
from apps.trips.models import Trip
from common.throttling import MapsExternalRateThrottle
from .serializers import DirectionsRequestSerializer, MapLoadTrackSerializer
from .services import MapsAndPlacesService, validate_coordinates
from .usage import OlaMapsUsageTracker


def _parse_int(raw_val, default: int, name: str) -> int:
    if raw_val in (None, ""):
        return default
    try:
        return int(raw_val)
    except (TypeError, ValueError):
        raise ValidationError({name: f"'{name}' must be a valid integer."})


class MapConfigView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(MapsAndPlacesService.get_map_config())


class MapUsageView(APIView):
    """Return monthly Ola Maps API usage counters and configurable safety limits."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(OlaMapsUsageTracker.get_summary())


class MapLoadTrackView(APIView):
    """Check safety threshold and record one frontend dynamic Ola Maps load."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [MapsExternalRateThrottle]

    def post(self, request):
        serializer = MapLoadTrackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        allowed, limit_source, limit_msg = OlaMapsUsageTracker.check_allowed("dynamic_map_loads")
        if not allowed:
            return Response(
                {
                    "allowed": False,
                    "source": limit_source,
                    "message": limit_msg,
                    "usage": OlaMapsUsageTracker.get_summary(),
                }
            )
        summary = OlaMapsUsageTracker.increment("dynamic_map_loads")
        return Response(
            {
                "allowed": True,
                "source": "ola_maps",
                "message": None,
                "usage": summary,
            }
        )


class DestinationMarkersView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        dest = get_object_or_404(Destination, slug=slug, is_active=True)
        return Response(MapsAndPlacesService.get_destination_markers(dest))


class OlaNearbyPlacesView(APIView):
    """Fetch nearby attractions, hotels, restaurants, and cafes via Ola Maps Nearby Search."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [MapsExternalRateThrottle]

    def get(self, request, slug):
        dest = get_object_or_404(Destination, slug=slug, is_active=True)
        category = request.query_params.get("category") or request.query_params.get("type") or "all"
        radius = _parse_int(request.query_params.get("radius"), 5000, "radius")
        max_results = _parse_int(request.query_params.get("max_results"), 20, "max_results")
        return Response(
            MapsAndPlacesService.fetch_nearby_places(dest, category=category, radius=radius, max_results=max_results)
        )


class OlaNearbyByCoordsView(APIView):
    """Fetch nearby attractions, hotels, restaurants, and cafes around validated coordinates."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [MapsExternalRateThrottle]

    def get(self, request):
        raw_lat = request.query_params.get("latitude")
        if raw_lat in (None, ""):
            raw_lat = request.query_params.get("lat")
        raw_lon = request.query_params.get("longitude")
        if raw_lon in (None, ""):
            raw_lon = request.query_params.get("lon")
        if raw_lon in (None, ""):
            raw_lon = request.query_params.get("lng")

        coords = validate_coordinates(raw_lat, raw_lon)
        if not coords:
            raise ValidationError(
                {"coordinates": "Valid 'latitude' (-90..90) and 'longitude' (-180..180) are required."}
            )

        category = request.query_params.get("category") or request.query_params.get("type") or "all"
        radius = _parse_int(request.query_params.get("radius"), 5000, "radius")
        max_results = _parse_int(request.query_params.get("max_results"), 20, "max_results")
        if radius < 500 or radius > 50000:
            raise ValidationError({"radius": "'radius' must be between 500 and 50000 meters."})
        if max_results < 1 or max_results > 40:
            raise ValidationError({"max_results": "'max_results' must be between 1 and 40."})

        return Response(
            MapsAndPlacesService.fetch_nearby_places_by_coordinates(
                latitude=coords[0],
                longitude=coords[1],
                category=category,
                radius=radius,
                max_results=max_results,
            )
        )


class PlacesAutocompleteView(APIView):
    """Autocomplete places and landmarks via Ola Maps Places Autocomplete API."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [MapsExternalRateThrottle]

    def get(self, request):
        query = request.query_params.get("q", "")
        lat = request.query_params.get("lat")
        lon = request.query_params.get("lon")
        radius = _parse_int(request.query_params.get("radius"), 50000, "radius")
        result = MapsAndPlacesService.autocomplete_places(query, lat=lat, lon=lon, radius=radius)
        if result.get("source") == "validation_error":
            raise ValidationError({"q": result["message"]})
        return Response(result)


class PlaceDetailsView(APIView):
    """Retrieve structured place details via Ola Maps Place Details API."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [MapsExternalRateThrottle]

    def get(self, request, place_id):
        result = MapsAndPlacesService.get_place_details(place_id)
        if result.get("source") == "validation_error":
            raise ValidationError({"place_id": result["message"]})
        return Response(result)


class PlacePhotoProxyView(APIView):
    """Proxy Ola Maps Place Photos without exposing OLA_MAPS_API_KEY to browsers."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [MapsExternalRateThrottle]

    def get(self, request):
        photo_ref = request.query_params.get("photo_reference") or request.query_params.get("name") or ""
        max_width_px = _parse_int(request.query_params.get("maxWidthPx"), 600, "maxWidthPx")
        content, content_type, err = MapsAndPlacesService.fetch_place_photo(photo_ref, max_width_px=max_width_px)
        if err:
            status_code = 400 if "Invalid" in err else 503
            return Response({"detail": err}, status=status_code)
        resp = HttpResponse(content, content_type=content_type or "image/jpeg")
        resp["Cache-Control"] = "public, max-age=86400"
        return resp


class GeocodeSearchView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [MapsExternalRateThrottle]

    def get(self, request):
        query = request.query_params.get("q", "")
        limit = _parse_int(request.query_params.get("limit"), 5, "limit")
        result = MapsAndPlacesService.geocode_forward(query, limit=limit)
        if result.get("source") == "validation_error":
            raise ValidationError({"q": result["message"]})
        return Response(result)


class GeocodeReverseView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [MapsExternalRateThrottle]

    def get(self, request):
        lat = request.query_params.get("lat")
        lon = request.query_params.get("lon")
        if not validate_coordinates(lat, lon):
            raise ValidationError(
                {"coordinates": "Valid 'lat' (-90..90) and 'lon' (-180..180) query params are required."}
            )
        return Response(MapsAndPlacesService.geocode_reverse(lat, lon))


class DirectionsView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [MapsExternalRateThrottle]

    def post(self, request):
        serializer = DirectionsRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        coords = [(pt["latitude"], pt["longitude"]) for pt in serializer.validated_data["coordinates"]]
        profile = serializer.validated_data.get("profile", "driving")
        alternatives = serializer.validated_data.get("alternatives", False)
        return Response(
            MapsAndPlacesService.calculate_route(coords, profile=profile, compute_alternatives=alternatives)
        )


class TripItineraryRouteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, trip_id):
        trip = get_object_or_404(Trip.objects.select_related("destination", "itinerary"), pk=trip_id)
        if trip.user_id != request.user.id and not request.user.is_staff:
            raise PermissionDenied("You do not have permission to view this trip's map route.")

        waypoints = []
        if hasattr(trip, "itinerary"):
            for day in trip.itinerary.days.prefetch_related("activities"):
                for act in day.activities.all():
                    coords = validate_coordinates(act.latitude, act.longitude)
                    if coords:
                        waypoints.append(
                            {
                                "day_number": day.day_number,
                                "activity_id": act.id,
                                "title": act.title,
                                "time_slot": act.time_slot,
                                "start_time": act.start_time,
                                "location_name": act.location_name,
                                "latitude": coords[0],
                                "longitude": coords[1],
                            }
                        )
        dest_markers = MapsAndPlacesService.get_destination_markers(trip.destination)

        road_route = None
        include_directions = str(request.query_params.get("include_directions", "")).lower() in ("1", "true", "yes")
        if include_directions and len(waypoints) >= 2:
            profile = request.query_params.get("profile", "driving")
            road_route = MapsAndPlacesService.calculate_route(
                [(w["latitude"], w["longitude"]) for w in waypoints],
                profile=profile,
            )

        return Response(
            {
                "trip_id": trip.id,
                "destination": dest_markers["destination"],
                "waypoints": waypoints,
                "catalog_markers": dest_markers["markers"],
                "road_route": road_route,
            }
        )
