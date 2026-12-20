from django.urls import path
from .views import (
    DestinationMarkersView,
    DirectionsView,
    GeocodeReverseView,
    GeocodeSearchView,
    MapConfigView,
    MapLoadTrackView,
    MapUsageView,
    OlaNearbyByCoordsView,
    OlaNearbyPlacesView,
    PlaceDetailsView,
    PlacePhotoProxyView,
    PlacesAutocompleteView,
    TripItineraryRouteView,
)

urlpatterns = [
    path("config/", MapConfigView.as_view(), name="maps-config"),
    path("usage/", MapUsageView.as_view(), name="maps-usage"),
    path("usage/map-load/", MapLoadTrackView.as_view(), name="maps-usage-map-load"),
    path("nearby/", OlaNearbyByCoordsView.as_view(), name="maps-nearby-coords"),
    path("destination/<slug:slug>/markers/", DestinationMarkersView.as_view(), name="maps-destination-markers"),
    path("destination/<slug:slug>/places/", OlaNearbyPlacesView.as_view(), name="maps-destination-places"),
    path("destination/<slug:slug>/nearby/", OlaNearbyPlacesView.as_view(), name="maps-destination-nearby"),
    path("places/autocomplete/", PlacesAutocompleteView.as_view(), name="maps-places-autocomplete"),
    path("places/photo/", PlacePhotoProxyView.as_view(), name="maps-places-photo"),
    path("places/<str:place_id>/", PlaceDetailsView.as_view(), name="maps-places-details"),
    path("geocode/search/", GeocodeSearchView.as_view(), name="maps-geocode-search"),
    path("geocode/reverse/", GeocodeReverseView.as_view(), name="maps-geocode-reverse"),
    path("directions/", DirectionsView.as_view(), name="maps-directions"),
    path("trip/<int:trip_id>/route/", TripItineraryRouteView.as_view(), name="maps-trip-route"),
]
