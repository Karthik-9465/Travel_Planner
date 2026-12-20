import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  Compass,
  Crosshair,
  Globe,
  Heart,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Utensils,
  X,
} from "lucide-react";
import {
  destinationsApi,
  formatDisplayAddress,
  isValidDestinationSlug,
  mapsApi,
  wishlistApi,
} from "../api/services";
import { extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Button } from "../components/common/Button";
import { CardGridSkeleton } from "../components/common/Skeleton";
import { EmptyState, ErrorState } from "../components/common/States";
import { Badge, Pagination, StarRating } from "../components/common/UiAtoms";
import { InteractiveMapView } from "../components/maps/InteractiveMapView";
import type { OlaNearbyResponse } from "../types";

type LocationMode = "current" | "destination";
type GeoStatus = "idle" | "requesting" | "granted" | "denied" | "unavailable" | "error";

function extractShortAreaName(displayName?: string | null): string | null {
  if (!displayName || typeof displayName !== "string") return null;
  const parts = displayName
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !/^\d{5,6}$/.test(p) && p.toLowerCase() !== "india");
  if (!parts.length) return null;
  // Prefer city/locality segment when multiple parts exist
  if (parts.length >= 3) return parts[parts.length - 2];
  return parts[0];
}

export function HotelsRestaurantsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const currentMapRef = useRef<HTMLDivElement | null>(null);

  const [locationMode, setLocationMode] = useState<LocationMode>("current");
  const [tab, setTab] = useState<"hotels" | "restaurants" | "attractions">("hotels");
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [page, setPage] = useState(1);

  // Browser geolocation state (never hardcoded to any city!)
  const [geoStatus, setGeoStatus] = useState<GeoStatus>("idle");
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [currentCoords, setCurrentCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [currentAreaLabel, setCurrentAreaLabel] = useState<string>("Your Location");

  // Inline Interactive Map state for current-location mode
  const [showCurrentMap, setShowCurrentMap] = useState(false);
  const [selectedMapPlaceId, setSelectedMapPlaceId] = useState<string | undefined>(undefined);

  const requestCurrentLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("unavailable");
      setGeoMessage("Geolocation is not supported by your browser. Switch to Search a Destination to explore places.");
      setCurrentCoords(null);
      return;
    }

    setGeoStatus("requesting");
    setGeoMessage(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latitude = pos.coords.latitude;
        const longitude = pos.coords.longitude;
        setCurrentCoords({ latitude, longitude });
        setGeoStatus("granted");
        setCurrentAreaLabel("Your Location");

        try {
          const rev = await mapsApi.geocodeReverse(latitude, longitude);
          const readable = extractShortAreaName(rev.result?.display_name);
          if (readable) {
            setCurrentAreaLabel(readable);
          }
        } catch {
          // Keep neutral label if reverse geocoding fails; never invent a city name.
        }
      },
      (err) => {
        setCurrentCoords(null);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoStatus("denied");
          setGeoMessage(
            "Location permission was denied. Enable browser location access or switch to Search a Destination."
          );
        } else if (err.code === err.TIMEOUT) {
          setGeoStatus("error");
          setGeoMessage("Location request timed out. Retry or switch to Search a Destination.");
        } else {
          setGeoStatus("unavailable");
          setGeoMessage("Unable to determine your current location. Retry or switch to Search a Destination.");
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }, []);

  useEffect(() => {
    if (locationMode === "current" && geoStatus === "idle") {
      requestCurrentLocation();
    }
  }, [locationMode, geoStatus, requestCurrentLocation]);

  const destinationsQuery = useQuery({
    queryKey: ["destinations-for-places"],
    queryFn: () => destinationsApi.list({ page_size: 50 }),
    staleTime: 300_000,
  });

  const availableDestinations = destinationsQuery.data?.results || [];

  useEffect(() => {
    if (locationMode !== "destination" || selectedSlug || !availableDestinations.length) return;
    const match = location
      ? availableDestinations.find((d) => d.name.toLowerCase().includes(location.toLowerCase()))
      : undefined;
    const next = match?.slug || availableDestinations[0].slug;
    if (isValidDestinationSlug(next)) {
      setSelectedSlug(next);
    }
  }, [locationMode, availableDestinations, location, selectedSlug]);

  const validSelectedSlug = isValidDestinationSlug(selectedSlug) ? selectedSlug.trim() : "";
  const selectedDest = availableDestinations.find((d) => d.slug === validSelectedSlug);
  const selectedDestName = selectedDest?.name || validSelectedSlug;
  const olaCategory = tab === "hotels" ? "hotel" : tab === "restaurants" ? "restaurant" : "attraction";

  // Curated Database Catalog queries run strictly in Destination mode
  const hotelsQuery = useQuery({
    queryKey: ["discover-hotels", search, location, categoryFilter, maxPrice, minRating, page],
    queryFn: () =>
      destinationsApi.hotels({
        ...(search ? { search } : {}),
        ...(location ? { location } : {}),
        ...(categoryFilter ? { category: categoryFilter } : {}),
        ...(maxPrice ? { max_price: maxPrice } : {}),
        ...(minRating ? { min_rating: minRating } : {}),
        page,
      }),
    enabled: locationMode === "destination" && tab === "hotels",
  });

  const restaurantsQuery = useQuery({
    queryKey: ["discover-restaurants", search, location, categoryFilter, minRating, page],
    queryFn: () =>
      destinationsApi.restaurants({
        ...(search ? { search } : {}),
        ...(location ? { location } : {}),
        ...(categoryFilter ? { price_level: categoryFilter } : {}),
        ...(minRating ? { min_rating: minRating } : {}),
        page,
      }),
    enabled: locationMode === "destination" && tab === "restaurants",
  });

  const attractionsQuery = useQuery({
    queryKey: ["discover-attractions", search, location, categoryFilter, minRating, page],
    queryFn: () =>
      destinationsApi.attractions({
        ...(search ? { search } : {}),
        ...(location ? { location } : {}),
        ...(categoryFilter ? { category: categoryFilter } : {}),
        ...(minRating ? { min_rating: minRating } : {}),
        page,
      }),
    enabled: locationMode === "destination" && tab === "attractions",
  });

  // Live Ola Maps Nearby Places query — strictly separated by mode!
  const livePlacesQuery = useQuery<OlaNearbyResponse>({
    queryKey:
      locationMode === "current"
        ? [
            "ola-nearby-coords",
            currentCoords?.latitude.toFixed(4),
            currentCoords?.longitude.toFixed(4),
            olaCategory,
            5000,
          ]
        : ["ola-nearby", validSelectedSlug, olaCategory, 5000],
    queryFn: ({ signal }) =>
      locationMode === "current"
        ? mapsApi.nearbyPlacesByCoords(
            currentCoords!.latitude,
            currentCoords!.longitude,
            olaCategory,
            5000,
            20,
            signal
          )
        : mapsApi.nearbyPlaces(validSelectedSlug, olaCategory, 5000, signal),
    enabled:
      locationMode === "current"
        ? Boolean(currentCoords)
        : Boolean(validSelectedSlug),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 300_000,
  });

  const filteredLivePlaces = useMemo(() => {
    const items = livePlacesQuery.data?.available ? livePlacesQuery.data.results : [];
    const q = search.trim().toLowerCase();
    const minR = minRating ? Number(minRating) : 0;
    return items.filter((item) => {
      if (q) {
        const hay = `${item.name} ${item.category || ""} ${item.address || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (minR > 0 && (item.rating == null || item.rating < minR)) return false;
      return true;
    });
  }, [livePlacesQuery.data, search, minRating]);

  const saveMut = useMutation({
    mutationFn: (payload: { item_type: "hotel" | "attraction"; hotel?: number; attraction?: number }) =>
      wishlistApi.add(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      showToast("Saved to wishlist!", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const activeQuery = tab === "hotels" ? hotelsQuery : tab === "restaurants" ? restaurantsQuery : attractionsQuery;
  const curatedCount = locationMode === "destination" ? activeQuery.data?.results.length || 0 : 0;
  const liveCount = filteredLivePlaces.length;
  const activeLocationHeading =
    locationMode === "current" ? currentAreaLabel : selectedDestName || "Selected Destination";

  const isWaitingForCurrentGps = locationMode === "current" && (geoStatus === "idle" || geoStatus === "requesting");
  const isCurrentGpsUnavailable =
    locationMode === "current" &&
    (geoStatus === "denied" || geoStatus === "unavailable" || geoStatus === "error") &&
    !currentCoords;

  const isLoadingSection =
    isWaitingForCurrentGps ||
    (locationMode === "destination" && (activeQuery.isLoading || (Boolean(validSelectedSlug) && livePlacesQuery.isLoading))) ||
    (locationMode === "current" && Boolean(currentCoords) && livePlacesQuery.isLoading);

  const bothEmpty =
    !isLoadingSection &&
    !isCurrentGpsUnavailable &&
    !(locationMode === "destination" && activeQuery.error) &&
    curatedCount === 0 &&
    liveCount === 0;

  const handleOpenCurrentMap = (placeId?: string) => {
    setSelectedMapPlaceId(placeId);
    setShowCurrentMap(true);
    setTimeout(() => {
      currentMapRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    }, 100);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-tealaccent-600 dark:text-amberaccent-400">
            Live Discovery
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-forest-800 dark:text-white mt-1">
            Hotels, Restaurants &amp; Nearby Attractions
          </h1>
          <p className="text-sm text-mutedslate dark:text-slate-300 mt-1.5">
            Discover live Ola Maps places around your current location or any catalog destination.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { key: "hotels", label: "Hotels", icon: Building2 },
            { key: "restaurants", label: "Restaurants", icon: Utensils },
            { key: "attractions", label: "Attractions", icon: Compass },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key as any);
                setCategoryFilter("");
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
                tab === item.key
                  ? "bg-tealaccent-600 text-white border-tealaccent-600"
                  : "border-slate-200 dark:border-navy-700 text-navy-700 dark:text-slate-200"
              }`}
            >
              <item.icon className="w-4 h-4" /> {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Location Mode Selector */}
      <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Discovery location mode">
          <button
            type="button"
            onClick={() => {
              setLocationMode("current");
              setPage(1);
              setShowCurrentMap(false);
              setSelectedMapPlaceId(undefined);
              if (!currentCoords) {
                requestCurrentLocation();
              }
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              locationMode === "current"
                ? "bg-navy-900 text-white border-navy-900 dark:bg-tealaccent-600 dark:border-tealaccent-600"
                : "border-slate-200 dark:border-navy-700 text-navy-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800"
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" /> My Current Location
          </button>
          <button
            type="button"
            onClick={() => {
              setLocationMode("destination");
              setPage(1);
              setShowCurrentMap(false);
              setSelectedMapPlaceId(undefined);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              locationMode === "destination"
                ? "bg-navy-900 text-white border-navy-900 dark:bg-tealaccent-600 dark:border-tealaccent-600"
                : "border-slate-200 dark:border-navy-700 text-navy-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800"
            }`}
          >
            <Globe className="w-3.5 h-3.5" /> Search a Destination
          </button>
        </div>

        <div className="text-xs text-slate-500 flex items-center gap-2">
          {locationMode === "current" ? (
            currentCoords ? (
              <span>
                Using browser location: <strong>{currentAreaLabel}</strong> ({currentCoords.latitude.toFixed(4)},{" "}
                {currentCoords.longitude.toFixed(4)})
              </span>
            ) : (
              <span>Allow browser location access to discover nearby places automatically.</span>
            )
          ) : (
            <span>
              Exploring destination: <strong>{selectedDestName || "Select a destination"}</strong>
            </span>
          )}
        </div>
      </div>

      {tab === "hotels" && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          <span>VoyageAI provides hotel discovery and planning estimates only — live room availability, confirmed prices, and reservations are not enabled.</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search name or cuisine..."
            className="w-full bg-transparent text-sm focus:outline-none"
          />
        </div>

        {locationMode === "destination" && (
          <>
            <select
              aria-label="Select destination"
              value={validSelectedSlug}
              onChange={(e) => {
                setSelectedSlug(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            >
              {availableDestinations.length === 0 ? (
                <option value="">No Destinations</option>
              ) : (
                availableDestinations.map((d) => (
                  <option key={d.slug} value={d.slug}>
                    {d.name}
                  </option>
                ))
              )}
            </select>
            <input
              value={location}
              onChange={(e) => { setLocation(e.target.value); setPage(1); }}
              placeholder="Filter database city..."
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {tab === "hotels" && (
              <>
                <select
                  value={categoryFilter}
                  onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
                >
                  <option value="">All Tiers (DB)</option>
                  <option value="budget">Budget</option>
                  <option value="midrange">Mid-range</option>
                  <option value="boutique">Boutique</option>
                  <option value="luxury">Luxury</option>
                </select>
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }}
                  placeholder="Max ₹/night (DB)"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
                />
              </>
            )}
            {tab === "restaurants" && (
              <select
                value={categoryFilter}
                onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              >
                <option value="">All Price Levels (DB)</option>
                <option value="budget">Budget ($)</option>
                <option value="moderate">Moderate ($$)</option>
                <option value="upscale">Upscale ($$$)</option>
                <option value="fine_dining">Fine Dining ($$$$)</option>
              </select>
            )}
            {tab === "attractions" && (
              <input
                value={categoryFilter}
                onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
                placeholder="Category (DB)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
            )}
          </>
        )}

        <select
          value={minRating}
          onChange={(e) => { setMinRating(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
        >
          <option value="">Any Rating</option>
          <option value="4.5">4.5+ Stars</option>
          <option value="4.0">4.0+ Stars</option>
        </select>
      </div>

      {/* Geolocation Denied / Unavailable Banner */}
      {isCurrentGpsUnavailable && (
        <div className="card-surface p-6 border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-900/20 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Current Location Unavailable
              </h2>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                {geoMessage || "Location permission was denied or unavailable."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={requestCurrentLocation}>
              <Crosshair className="w-3.5 h-3.5" /> Try Current Location Again
            </Button>
            <Button size="sm" onClick={() => setLocationMode("destination")}>
              <Globe className="w-3.5 h-3.5" /> Search a Destination
            </Button>
          </div>
        </div>
      )}

      {isLoadingSection ? (
        <div className="space-y-3">
          {isWaitingForCurrentGps && (
            <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-tealaccent-600" />
              <span>Requesting your browser location to discover nearby places...</span>
            </div>
          )}
          <CardGridSkeleton count={6} />
        </div>
      ) : locationMode === "destination" && activeQuery.error ? (
        <ErrorState message={extractApiError(activeQuery.error)} onRetry={() => activeQuery.refetch()} />
      ) : isCurrentGpsUnavailable ? null : bothEmpty ? (
        <EmptyState
          title="No places found"
          description={
            livePlacesQuery.data && !livePlacesQuery.data.available
              ? livePlacesQuery.data.message || "Try adjusting your search or filter criteria."
              : "No matching places were found for this location and filter criteria."
          }
        />
      ) : (
        <div className="space-y-8">
          {locationMode === "destination" && curatedCount > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                  Database Catalog ({activeQuery.data?.count || curatedCount})
                </h2>
                <Badge variant="neutral">Curated Catalog</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {tab === "hotels" &&
                  hotelsQuery.data?.results.map((h) => (
                    <div key={h.id} className="card-surface p-5 space-y-3 flex flex-col">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h3 className="font-semibold text-navy-900 dark:text-white">{h.name}</h3>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-tealaccent-600" /> {h.destination_name} •{" "}
                            {formatDisplayAddress(h.address)}
                          </p>
                        </div>
                        <StarRating value={h.rating} />
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="teal">{h.category}</Badge>
                        <span className="text-sm font-semibold">Est. {h.currency} {Number(h.price_per_night).toFixed(0)}/night</span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 flex-1">{h.description}</p>
                      {user && (
                        <button
                          type="button"
                          onClick={() => saveMut.mutate({ item_type: "hotel", hotel: h.id })}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-tealaccent-600 hover:underline self-start"
                        >
                          <Heart className="w-3.5 h-3.5" /> Save to Wishlist
                        </button>
                      )}
                    </div>
                  ))}

                {tab === "restaurants" &&
                  restaurantsQuery.data?.results.map((r) => (
                    <div key={r.id} className="card-surface p-5 space-y-3 flex flex-col">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h3 className="font-semibold text-navy-900 dark:text-white">{r.name}</h3>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-tealaccent-600" /> {r.destination_name} •{" "}
                            {formatDisplayAddress(r.address)}
                          </p>
                        </div>
                        <StarRating value={r.rating} />
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="amber">{r.cuisine_type}</Badge>
                        <span className="text-xs font-semibold">Est. {r.currency} {Number(r.average_cost).toFixed(0)}</span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 flex-1">{r.description}</p>
                    </div>
                  ))}

                {tab === "attractions" &&
                  attractionsQuery.data?.results.map((a) => (
                    <div key={a.id} className="card-surface p-5 space-y-3 flex flex-col">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h3 className="font-semibold text-navy-900 dark:text-white">{a.name}</h3>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-tealaccent-600" /> {a.destination_name}
                          </p>
                        </div>
                        <StarRating value={a.rating} />
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="navy">{a.category}</Badge>
                        <span className="text-xs font-semibold">Est. {a.currency} {Number(a.estimated_cost).toFixed(0)}</span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 flex-1">{a.description}</p>
                      {user && (
                        <button
                          type="button"
                          onClick={() => saveMut.mutate({ item_type: "attraction", attraction: a.id })}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-tealaccent-600 hover:underline self-start"
                        >
                          <Heart className="w-3.5 h-3.5" /> Save to Wishlist
                        </button>
                      )}
                    </div>
                  ))}
              </div>
              {activeQuery.data && (
                <Pagination page={page} totalCount={activeQuery.data.count} onPageChange={setPage} />
              )}
            </section>
          )}

          {/* Live Ola Maps Section */}
          {(locationMode === "current" ? Boolean(currentCoords) : Boolean(validSelectedSlug)) && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-tealaccent-700 dark:text-tealaccent-400">
                    {livePlacesQuery.data?.cached ? "Cached" : "Live"} Places Near {activeLocationHeading} ({liveCount})
                  </h2>
                  <Badge variant={livePlacesQuery.data?.cached ? "navy" : "teal"}>
                    {livePlacesQuery.data?.cached ? "Cached Ola Places" : "Live Ola Places"}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  {locationMode === "current" && currentCoords && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenCurrentMap(undefined)}
                    >
                      <MapPin className="w-3.5 h-3.5" /> Open Map
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={livePlacesQuery.isFetching}
                    onClick={() => livePlacesQuery.refetch()}
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh
                  </Button>
                </div>
              </div>

              {livePlacesQuery.error && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 p-3 text-xs text-rose-800 flex items-center justify-between gap-2">
                  <span>Failed to load live Ola Maps places.</span>
                  <Button size="sm" variant="outline" onClick={() => livePlacesQuery.refetch()}>
                    Retry
                  </Button>
                </div>
              )}

              {livePlacesQuery.data && !livePlacesQuery.data.available && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 p-3 text-xs text-amber-900 flex items-center justify-between gap-2">
                  <span>{livePlacesQuery.data.message || "Live Ola Maps places are currently unavailable."}</span>
                  <Button size="sm" variant="outline" onClick={() => livePlacesQuery.refetch()}>
                    Retry
                  </Button>
                </div>
              )}

              {livePlacesQuery.data?.available && liveCount === 0 && (
                <div className="card-surface p-4 text-xs text-slate-600 dark:text-slate-300">
                  No live Ola Maps places matched the active search or rating filter.
                </div>
              )}

              {liveCount > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredLivePlaces.map((item) => {
                    const distRaw = item.metadata?.distance_meters;
                    const distNum = distRaw != null ? Number(distRaw) : NaN;
                    const distLabel = Number.isFinite(distNum)
                      ? distNum >= 1000
                        ? `${(distNum / 1000).toFixed(1)} km away`
                        : `${Math.round(distNum)} m away`
                      : null;
                    const placeKey = item.place_id || item.id;

                    return (
                      <div key={item.id} className="card-surface p-5 space-y-3 flex flex-col">
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <h3 className="font-semibold text-navy-900 dark:text-white">{item.name}</h3>
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3.5 h-3.5 text-tealaccent-600 shrink-0" />
                              <span className="line-clamp-2">{formatDisplayAddress(item.address)}</span>
                            </p>
                          </div>
                          {item.rating != null && item.rating > 0 ? (
                            <StarRating value={item.rating} />
                          ) : (
                            <Badge variant="neutral">Unrated</Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={livePlacesQuery.data?.cached ? "navy" : "teal"}>
                            {item.category}
                          </Badge>
                          {distLabel && <span className="text-xs text-slate-500">{distLabel}</span>}
                        </div>
                        <p className="text-[11px] text-slate-500 flex-1">
                          Live Ola Maps listing — pricing and availability are not provided by this endpoint.
                        </p>
                        {locationMode === "destination" && validSelectedSlug ? (
                          <Link
                            to={`/destinations/${validSelectedSlug}?tab=map&category=${olaCategory}&place=${encodeURIComponent(
                              placeKey
                            )}`}
                            className="text-xs font-semibold text-tealaccent-600 hover:underline self-start inline-flex items-center gap-1"
                          >
                            <MapPin className="w-3.5 h-3.5" /> View on Interactive Map
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenCurrentMap(placeKey)}
                            className="text-xs font-semibold text-tealaccent-600 hover:underline self-start inline-flex items-center gap-1"
                          >
                            <MapPin className="w-3.5 h-3.5" /> View on Interactive Map
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Inline Interactive Map for Current Location Mode */}
          {locationMode === "current" && currentCoords && showCurrentMap && (
            <section ref={currentMapRef} id="current-location-map" className="card-surface p-4 space-y-3 scroll-mt-24">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-navy-900 dark:text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-tealaccent-600" />
                  Interactive Map Near {currentAreaLabel}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCurrentMap(false)}
                  className="text-slate-400 hover:text-navy-900 dark:hover:text-white p-1"
                  aria-label="Close map"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <InteractiveMapView
                center={{
                  name: currentAreaLabel,
                  latitude: currentCoords.latitude,
                  longitude: currentCoords.longitude,
                }}
                markers={[]}
                useCoordinatesForNearby
                autoLoadLive
                initialNearbyCategory={olaCategory}
                initialSelectedPlaceId={selectedMapPlaceId}
              />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
