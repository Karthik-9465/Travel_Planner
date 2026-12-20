import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { Info } from "lucide-react";
import { extractApiError } from "../../api/client";
import { formatDisplayAddress, isValidDestinationSlug, mapsApi } from "../../api/services";
import type {
  OlaNearbyResponse,
  PlaceAutocompleteItem,
  PlaceDetailsItem,
  RouteCalculationResponse,
  RouteTravelMode,
} from "../../types";
import type { MapMarkerPoint } from "./mapTypes";
import { OlaAutocomplete } from "./OlaAutocomplete";
import {
  CategoryFilterToolbar,
  MappedPlacesSideList,
  NearbyControlsBar,
  NearbyStatusBanners,
  PlaceDetailsPanel,
  RoutePlannerSection,
  UsageMonitorBar,
} from "./OlaMapControls";
import { OlaMapView } from "./OlaMapView";

export type { MapMarkerPoint };

export function InteractiveMapView({
  center,
  markers,
  destinationSlug,
  showRoute = false,
  roadRoute,
  routeProfile,
  onRouteProfileChange,
  routeLoading = false,
  autoLoadLive = false,
  useCoordinatesForNearby = false,
  initialSelectedPlaceId,
  initialNearbyCategory,
}: {
  center: { name: string; latitude: number; longitude: number };
  markers: MapMarkerPoint[];
  destinationSlug?: string;
  showRoute?: boolean;
  roadRoute?: RouteCalculationResponse | null;
  routeProfile?: RouteTravelMode;
  onRouteProfileChange?: (profile: RouteTravelMode) => void;
  routeLoading?: boolean;
  autoLoadLive?: boolean;
  useCoordinatesForNearby?: boolean;
  initialSelectedPlaceId?: string;
  initialNearbyCategory?: string;
}) {
  const olaBrowserApiKey = (import.meta.env.VITE_OLA_MAPS_API_KEY || "").trim();
  const validDestinationSlug = isValidDestinationSlug(destinationSlug) ? destinationSlug.trim() : undefined;
  const hasValidCenterCoords =
    Number.isFinite(center.latitude) &&
    Number.isFinite(center.longitude) &&
    center.latitude >= -90 &&
    center.latitude <= 90 &&
    center.longitude >= -180 &&
    center.longitude <= 180;
  const canQueryLiveNearby = Boolean(validDestinationSlug || (useCoordinatesForNearby && hasValidCenterCoords));

  const { data: config, refetch: refetchConfig } = useQuery({
    queryKey: ["maps-config"],
    queryFn: mapsApi.config,
    staleTime: 300_000,
  });

  const queryClient = useQueryClient();
  const [filterType, setFilterType] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<MapMarkerPoint | null>(null);

  // Ola Maps Places Nearby Search state
  const [loadLiveNearby, setLoadLiveNearby] = useState(autoLoadLive);
  const [nearbyRadius, setNearbyRadius] = useState(5000);
  const [nearbyCategory, setNearbyCategory] = useState(
    initialNearbyCategory && ["all", "attraction", "hotel", "restaurant", "cafe"].includes(initialNearbyCategory)
      ? initialNearbyCategory
      : "all"
  );
  const [retainedPlacesResponse, setRetainedPlacesResponse] = useState<OlaNearbyResponse | null>(null);
  const [initialSelectionMissing, setInitialSelectionMissing] = useState(false);
  const appliedInitialPlaceRef = useRef<string | null>(null);

  useEffect(() => {
    setRetainedPlacesResponse(null);
    appliedInitialPlaceRef.current = null;
    setInitialSelectionMissing(false);
  }, [validDestinationSlug, useCoordinatesForNearby, center.latitude, center.longitude, initialSelectedPlaceId]);

  const {
    data: liveNearby,
    isFetching: liveLoading,
    error: liveError,
    refetch: refetchNearby,
  } = useQuery<OlaNearbyResponse>({
    queryKey: useCoordinatesForNearby && !validDestinationSlug
      ? ["ola-nearby-coords", center.latitude.toFixed(4), center.longitude.toFixed(4), nearbyCategory, nearbyRadius]
      : ["ola-nearby", validDestinationSlug, nearbyCategory, nearbyRadius],
    queryFn: ({ signal }) =>
      useCoordinatesForNearby && !validDestinationSlug
        ? mapsApi.nearbyPlacesByCoords(center.latitude, center.longitude, nearbyCategory, nearbyRadius, 20, signal)
        : mapsApi.nearbyPlaces(validDestinationSlug!, nearbyCategory, nearbyRadius, signal),
    enabled: canQueryLiveNearby && loadLiveNearby,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 300_000,
  });

  useEffect(() => {
    if (liveNearby?.available) {
      setRetainedPlacesResponse(liveNearby);
    }
  }, [liveNearby]);

  const activePlacesResponse = liveNearby?.available ? liveNearby : retainedPlacesResponse;
  const isRetainedFallback = Boolean(
    !liveNearby?.available && retainedPlacesResponse?.available && (liveError || liveNearby)
  );
  const isEffectiveCached = Boolean(activePlacesResponse?.cached || isRetainedFallback);

  // Interactive point-to-point Ola Maps Directions state
  const [originId, setOriginId] = useState<string>("");
  const [destinationId, setDestinationId] = useState<string>("");
  const [interactiveProfile, setInteractiveProfile] = useState<RouteTravelMode>("driving");
  const [requestAlternatives, setRequestAlternatives] = useState(false);
  const [selectedAlternativeIdx, setSelectedAlternativeIdx] = useState(0);
  const [routeActive, setRouteActive] = useState(false);
  const [routeValidationError, setRouteValidationError] = useState<string | null>(null);
  const [routeResolving, setRouteResolving] = useState(false);
  const [resolvedPair, setResolvedPair] = useState<{
    pairKey: string;
    origin: { latitude: number; longitude: number };
    dest: { latitude: number; longitude: number };
  } | null>(null);

  // Reverse geocoding & place selection state
  const [pickedPoint, setPickedPoint] = useState<MapMarkerPoint | null>(null);
  const [reverseMode, setReverseMode] = useState(false);
  const [reverseAddress, setReverseAddress] = useState<string | null>(null);
  const [reverseLoading, setReverseLoading] = useState(false);

  // Place details drawer state
  const [placeDetails, setPlaceDetails] = useState<PlaceDetailsItem | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const detailsAbortRef = useRef<AbortController | null>(null);

  const destinationPin: MapMarkerPoint = useMemo(
    () => ({
      id: `dest-center-${center.name}`,
      type: "destination",
      name: center.name,
      category: "Destination Center",
      latitude: center.latitude,
      longitude: center.longitude,
      data_origin: "database",
      source: "destination_center",
    }),
    [center.name, center.latitude, center.longitude]
  );

  const combinedPlaceMarkers = useMemo(() => {
    const liveItems: MapMarkerPoint[] = (activePlacesResponse?.available ? activePlacesResponse.results : []).map(
      (item) => ({
        id: item.place_id ? `ola-${item.place_id}` : item.id,
        place_id: item.place_id,
        type: item.type,
        name: (item.name || "").trim() || "Unnamed Place",
        category: item.category,
        address: formatDisplayAddress(item.address),
        latitude: item.latitude,
        longitude: item.longitude,
        rating: item.rating,
        user_rating_count: item.user_rating_count,
        photo_url: item.photo_url,
        source: item.source,
        data_origin: "external_live",
        isCached: isEffectiveCached,
        metadata: item.metadata,
      })
    );

    const seen = new Set<string>();
    const deduped: MapMarkerPoint[] = [];
    const candidates = [...markers, ...liveItems];
    if (pickedPoint) candidates.push(pickedPoint);

    for (const pt of candidates) {
      if (seen.has(pt.id)) continue;
      seen.add(pt.id);
      deduped.push({
        ...pt,
        name: (pt.name || "").trim() || "Unnamed Place",
      });
    }
    return deduped;
  }, [markers, activePlacesResponse, isEffectiveCached, pickedPoint]);

  const categoryCounts = useMemo(() => {
    const counts = {
      all: combinedPlaceMarkers.length,
      attraction: 0,
      hotel: 0,
      restaurant: 0,
      cafe: 0,
      waypoint: 0,
      search: 0,
    };
    for (const pt of combinedPlaceMarkers) {
      if (pt.type in counts) {
        counts[pt.type as keyof typeof counts] += 1;
      }
    }
    return counts;
  }, [combinedPlaceMarkers]);

  const filteredPlaceMarkers = useMemo(
    () =>
      filterType === "all"
        ? combinedPlaceMarkers
        : combinedPlaceMarkers.filter((m) => m.type === filterType),
    [combinedPlaceMarkers, filterType]
  );

  // Sync resolved geocoded coordinates back onto rendered markers so R/C/H pins match the route endpoints.
  const syncedFilteredMarkers = useMemo(() => {
    if (!resolvedPair) return filteredPlaceMarkers;
    const activeKey = `${originId}|${destinationId}`;
    if (resolvedPair.pairKey !== activeKey) return filteredPlaceMarkers;
    return filteredPlaceMarkers.map((m) => {
      if (m.id === originId) {
        return { ...m, latitude: resolvedPair.origin.latitude, longitude: resolvedPair.origin.longitude };
      }
      if (m.id === destinationId) {
        return { ...m, latitude: resolvedPair.dest.latitude, longitude: resolvedPair.dest.longitude };
      }
      return m;
    });
  }, [filteredPlaceMarkers, resolvedPair, originId, destinationId]);

  const catalogMarkers = useMemo(
    () => filteredPlaceMarkers.filter((m) => m.data_origin !== "external_live"),
    [filteredPlaceMarkers]
  );

  const olaPlaceMarkers = useMemo(
    () => filteredPlaceMarkers.filter((m) => m.data_origin === "external_live"),
    [filteredPlaceMarkers]
  );

  const routeChoices = useMemo(
    () =>
      combinedPlaceMarkers.filter(
        (pt) => Number.isFinite(pt.latitude) && Number.isFinite(pt.longitude)
      ),
    [combinedPlaceMarkers]
  );

  useEffect(() => {
    if (routeChoices.length < 2) return;
    const hasOrigin = routeChoices.some((c) => c.id === originId);
    const hasDest = routeChoices.some((c) => c.id === destinationId);
    if (hasOrigin && hasDest) return;

    const preferredOrigin =
      routeChoices.find((c) => c.name.toLowerCase().includes("tea museum")) || routeChoices[0];
    const preferredDest =
      routeChoices.find(
        (c) => c.id !== preferredOrigin.id && c.name.toLowerCase().includes("mattupetty dam")
      ) || routeChoices.find((c) => c.id !== preferredOrigin.id);

    if (!hasOrigin) setOriginId(preferredOrigin.id);
    if (!hasDest && preferredDest) setDestinationId(preferredDest.id);
  }, [routeChoices, originId, destinationId]);

  const originMarker = useMemo(
    () => routeChoices.find((c) => c.id === originId) || null,
    [routeChoices, originId]
  );
  const destMarker = useMemo(
    () => routeChoices.find((c) => c.id === destinationId) || null,
    [routeChoices, destinationId]
  );

  const activePairKey = originMarker && destMarker ? `${originMarker.id}|${destMarker.id}` : "";
  const effectiveOriginCoords =
    resolvedPair && resolvedPair.pairKey === activePairKey
      ? resolvedPair.origin
      : originMarker
        ? { latitude: originMarker.latitude, longitude: originMarker.longitude }
        : null;
  const effectiveDestCoords =
    resolvedPair && resolvedPair.pairKey === activePairKey
      ? resolvedPair.dest
      : destMarker
        ? { latitude: destMarker.latitude, longitude: destMarker.longitude }
        : null;

  useEffect(() => {
    if (resolvedPair && resolvedPair.pairKey !== activePairKey) {
      setResolvedPair(null);
    }
  }, [activePairKey, resolvedPair]);

  const {
    data: interactiveRoute,
    isFetching: interactiveRouteLoading,
    error: interactiveRouteError,
    refetch: refetchInteractiveRoute,
  } = useQuery<RouteCalculationResponse>({
    queryKey: [
      "ola-routes-directions",
      originMarker?.id,
      effectiveOriginCoords?.latitude,
      effectiveOriginCoords?.longitude,
      destMarker?.id,
      effectiveDestCoords?.latitude,
      effectiveDestCoords?.longitude,
      interactiveProfile,
      requestAlternatives,
    ],
    queryFn: () =>
      mapsApi.calculateDirections(
        [
          { latitude: effectiveOriginCoords!.latitude, longitude: effectiveOriginCoords!.longitude },
          { latitude: effectiveDestCoords!.latitude, longitude: effectiveDestCoords!.longitude },
        ],
        interactiveProfile,
        requestAlternatives
      ),
    enabled:
      !showRoute &&
      routeActive &&
      Boolean(originMarker) &&
      Boolean(destMarker) &&
      Boolean(effectiveOriginCoords) &&
      Boolean(effectiveDestCoords) &&
      originMarker!.id !== destMarker!.id,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 300_000,
  });

  useEffect(() => {
    setSelectedAlternativeIdx(0);
  }, [interactiveRoute]);

  const effectiveRoadRoute = showRoute ? roadRoute : routeActive ? interactiveRoute || null : null;
  const effectiveRouteLoading = showRoute ? routeLoading : routeResolving || (routeActive && interactiveRouteLoading);

  const activeAlternativeRoute =
    effectiveRoadRoute?.available &&
    effectiveRoadRoute.alternative_routes &&
    effectiveRoadRoute.alternative_routes.length > 0 &&
    selectedAlternativeIdx > 0
      ? effectiveRoadRoute.alternative_routes[selectedAlternativeIdx - 1]
      : null;

  const displayedDistanceKm = activeAlternativeRoute?.distance_km ?? effectiveRoadRoute?.distance_km;
  const displayedDurationMins =
    activeAlternativeRoute?.duration_minutes ?? effectiveRoadRoute?.duration_minutes;
  const displayedSegments = activeAlternativeRoute?.segments ?? effectiveRoadRoute?.segments;
  const displayedGeometry =
    effectiveRoadRoute?.available
      ? activeAlternativeRoute?.geometry || effectiveRoadRoute.geometry
      : null;

  const resolveAccurateCoords = async (marker: MapMarkerPoint): Promise<{ latitude: number; longitude: number } | null> => {
    const needsContext =
      Boolean(center.name) &&
      !marker.name.toLowerCase().includes(center.name.toLowerCase());
    const query = `${marker.name}${needsContext ? ` ${center.name}` : ""}`.trim();
    try {
      const geo = await mapsApi.geocodeSearch(query, 1);
      const first = geo.available ? geo.results?.[0] : null;
      if (first && Number.isFinite(first.latitude) && Number.isFinite(first.longitude)) {
        return { latitude: first.latitude, longitude: first.longitude };
      }
    } catch {
      // fall through to place details
    }
    if (marker.place_id && marker.source === "ola_places") {
      try {
        const det = await mapsApi.placeDetails(marker.place_id);
        const r = det.available ? det.result : null;
        if (r && r.latitude != null && r.longitude != null && Number.isFinite(r.latitude) && Number.isFinite(r.longitude)) {
          return { latitude: r.latitude, longitude: r.longitude };
        }
      } catch {
        // return null below
      }
    }
    return null;
  };

  const handleCalculateInteractiveRoute = async () => {
    setRouteValidationError(null);
    if (!originMarker || !destMarker) {
      setRouteValidationError("Select both an origin and a destination place.");
      return;
    }
    if (originMarker.id === destMarker.id) {
      setRouteValidationError("Origin and destination must be different locations.");
      return;
    }

    let nextOrigin = { latitude: originMarker.latitude, longitude: originMarker.longitude };
    let nextDest = { latitude: destMarker.latitude, longitude: destMarker.longitude };
    const namesDiffer =
      originMarker.name.trim().toLowerCase() !== destMarker.name.trim().toLowerCase();
    const hasValidOrigin = Number.isFinite(nextOrigin.latitude) && Number.isFinite(nextOrigin.longitude);
    const hasValidDest = Number.isFinite(nextDest.latitude) && Number.isFinite(nextDest.longitude);
    const coordsLookIdentical =
      hasValidOrigin &&
      hasValidDest &&
      Math.abs(nextOrigin.latitude - nextDest.latitude) < 0.0002 &&
      Math.abs(nextOrigin.longitude - nextDest.longitude) < 0.0002;

    // Some Ola Maps Nearby Search records (e.g., Goa) return identical placeholder center coordinates.
    // Resolve real coordinates via Ola Geocoding / Place Details before rejecting distinctly named places.
    if ((!hasValidOrigin || !hasValidDest || coordsLookIdentical) && namesDiffer) {
      setRouteResolving(true);
      try {
        const [resolvedOrig, resolvedDest] = await Promise.all([
          !hasValidOrigin || coordsLookIdentical ? resolveAccurateCoords(originMarker) : Promise.resolve(nextOrigin),
          !hasValidDest || coordsLookIdentical ? resolveAccurateCoords(destMarker) : Promise.resolve(nextDest),
        ]);
        if (resolvedOrig) nextOrigin = resolvedOrig;
        if (resolvedDest) nextDest = resolvedDest;
      } finally {
        setRouteResolving(false);
      }
    }

    if (
      !Number.isFinite(nextOrigin.latitude) ||
      !Number.isFinite(nextOrigin.longitude) ||
      !Number.isFinite(nextDest.latitude) ||
      !Number.isFinite(nextDest.longitude)
    ) {
      setRouteValidationError("Selected locations do not have valid map coordinates.");
      return;
    }
    if (
      Math.abs(nextOrigin.latitude - nextDest.latitude) < 0.0002 &&
      Math.abs(nextOrigin.longitude - nextDest.longitude) < 0.0002
    ) {
      setRouteValidationError(
        namesDiffer
          ? "Could not verify distinct coordinates for the selected places. Try searching by exact place name."
          : "Origin and destination must be different locations."
      );
      return;
    }

    setResolvedPair({ pairKey: activePairKey, origin: nextOrigin, dest: nextDest });
    if (routeActive) {
      refetchInteractiveRoute();
    } else {
      setRouteActive(true);
    }
  };

  const interactiveRouteErrorMsg = useMemo(() => {
    if (!interactiveRouteError) return null;
    const axErr = interactiveRouteError as AxiosError;
    if (axErr?.response?.status === 401) {
      return "Sign in required to calculate Ola Maps road directions.";
    }
    return extractApiError(interactiveRouteError);
  }, [interactiveRouteError]);

  const boundsPoints = useMemo(() => {
    if (!showRoute && routeActive && effectiveRoadRoute?.available && effectiveOriginCoords && effectiveDestCoords && originMarker && destMarker) {
      return [
        { ...originMarker, latitude: effectiveOriginCoords.latitude, longitude: effectiveOriginCoords.longitude },
        { ...destMarker, latitude: effectiveDestCoords.latitude, longitude: effectiveDestCoords.longitude },
      ];
    }
    return [destinationPin, ...syncedFilteredMarkers];
  }, [showRoute, routeActive, effectiveRoadRoute, effectiveOriginCoords, effectiveDestCoords, originMarker, destMarker, destinationPin, syncedFilteredMarkers]);

  const waypointPositions = useMemo(
    () =>
      combinedPlaceMarkers
        .filter((m) => m.type === "waypoint")
        .map((m) => [m.latitude, m.longitude] as [number, number]),
    [combinedPlaceMarkers]
  );

  const handleInspectPlaceDetails = async (placeId: string) => {
    detailsAbortRef.current?.abort();
    const controller = new AbortController();
    detailsAbortRef.current = controller;

    setDetailsLoading(true);
    setDetailsError(null);
    try {
      const res = await mapsApi.placeDetails(placeId, controller.signal);
      if (controller.signal.aborted) return;
      if (res.available && res.result) {
        setPlaceDetails(res.result);
        if (
          res.result.latitude != null &&
          res.result.longitude != null &&
          Number.isFinite(res.result.latitude) &&
          Number.isFinite(res.result.longitude)
        ) {
          const nextPin: MapMarkerPoint = {
            id: `ola-${res.result.place_id}`,
            place_id: res.result.place_id,
            type: "search",
            name: res.result.name,
            category: res.result.category || res.result.type || "Ola Place",
            address: res.result.formatted_address,
            latitude: res.result.latitude,
            longitude: res.result.longitude,
            rating: res.result.rating,
            user_rating_count: res.result.user_rating_count,
            source: res.result.source || "ola_places",
            data_origin: "external_live",
          };
          setPickedPoint(nextPin);
          setSelectedId(nextPin.id);
          setSelectedMarker(nextPin);
        }
      } else {
        setDetailsError(res.message || "Place details are unavailable.");
      }
    } catch (err: any) {
      if (err?.name !== "CanceledError" && err?.name !== "AbortError") {
        setDetailsError("Unable to load Ola Place details.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setDetailsLoading(false);
      }
    }
  };

  const handleSelectAutocomplete = async (item: PlaceAutocompleteItem) => {
    if (
      item.latitude != null &&
      item.longitude != null &&
      Number.isFinite(item.latitude) &&
      Number.isFinite(item.longitude)
    ) {
      const quickPin: MapMarkerPoint = {
        id: `ola-${item.place_id}`,
        place_id: item.place_id,
        type: "search",
        name: item.main_text,
        category: "Search Result",
        address: item.description,
        latitude: item.latitude,
        longitude: item.longitude,
        source: "ola_places",
        data_origin: "external_live",
      };
      setPickedPoint(quickPin);
      setSelectedId(quickPin.id);
      setSelectedMarker(quickPin);
    }
    await handleInspectPlaceDetails(item.place_id);
  };

  useEffect(() => {
    const target = (initialSelectedPlaceId || "").trim();
    if (!target || appliedInitialPlaceRef.current === target) return;
    const match = combinedPlaceMarkers.find(
      (pt) => pt.id === target || pt.place_id === target || pt.id === `ola-${target}`
    );
    if (match) {
      appliedInitialPlaceRef.current = target;
      setInitialSelectionMissing(false);
      setSelectedId(match.id);
      setSelectedMarker(match);
      if (match.type !== "destination" && match.type !== "waypoint" && match.type !== "search") {
        setFilterType("all");
      }
      if (match.place_id && match.source === "ola_places") {
        handleInspectPlaceDetails(match.place_id);
      }
      return;
    }
    if (!liveLoading && (!canQueryLiveNearby || !loadLiveNearby || Boolean(liveNearby) || Boolean(liveError))) {
      setInitialSelectionMissing(true);
    }
  }, [initialSelectedPlaceId, combinedPlaceMarkers, liveLoading, canQueryLiveNearby, loadLiveNearby, liveNearby, liveError]);

  const handleMapReverseClick = async (lat: number, lon: number) => {
    setReverseLoading(true);
    setReverseAddress(null);
    try {
      const res = await mapsApi.geocodeReverse(lat, lon);
      if (res.available && res.result) {
        setReverseAddress(res.result.display_name);
        const nextPin: MapMarkerPoint = {
          id: `rev-${lat.toFixed(4)}-${lon.toFixed(4)}`,
          place_id: res.result.place_id,
          type: "search",
          name: "Selected Location",
          category: "Reverse Geocoded",
          address: res.result.display_name,
          latitude: lat,
          longitude: lon,
          source: "ola_geocoding",
          data_origin: "external_live",
        };
        setPickedPoint(nextPin);
        setSelectedId(nextPin.id);
        setSelectedMarker(nextPin);
      } else {
        setReverseAddress(res.message || "No address found for this location.");
      }
    } catch {
      setReverseAddress("Ola reverse geocoding failed.");
    } finally {
      setReverseLoading(false);
    }
  };

  const hasValidCenter = Number.isFinite(center.latitude) && Number.isFinite(center.longitude);

  if (!hasValidCenter) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        Destination coordinates are missing or invalid; map cannot be displayed.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <CategoryFilterToolbar
        categoryCounts={categoryCounts}
        filterType={filterType}
        showRoute={showRoute}
        center={center}
        onFilterChange={setFilterType}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <OlaAutocomplete
          center={center}
          placesConfigured={config?.places_configured !== false}
          reverseMode={reverseMode}
          reverseLoading={reverseLoading}
          reverseAddress={reverseAddress}
          onToggleReverseMode={() => setReverseMode((r) => !r)}
          onSelectPrediction={handleSelectAutocomplete}
          onPickSearchMarker={(pt) => {
            setPickedPoint(pt);
            setSelectedId(pt.id);
            setSelectedMarker(pt);
          }}
        />

        {canQueryLiveNearby && (
          <NearbyControlsBar
            nearbyCategory={nearbyCategory}
            nearbyRadius={nearbyRadius}
            loadLiveNearby={loadLiveNearby}
            liveLoading={liveLoading}
            onCategoryChange={(next) => {
              const cachedAll = validDestinationSlug
                ? queryClient.getQueryData<OlaNearbyResponse>([
                    "ola-nearby",
                    validDestinationSlug,
                    "all",
                    nearbyRadius,
                  ])
                : undefined;
              if (cachedAll?.available && (cachedAll.count ?? cachedAll.results.length) < 20) {
                setNearbyCategory("all");
                setFilterType(next);
              } else {
                setNearbyCategory(next);
                setFilterType(next);
              }
            }}
            onRadiusChange={setNearbyRadius}
            onLoadOrRefresh={() => {
              if (loadLiveNearby) {
                refetchNearby();
              } else {
                setLoadLiveNearby(true);
              }
            }}
          />
        )}
      </div>

      <NearbyStatusBanners
        liveLoading={liveLoading}
        liveError={liveError}
        liveNearby={liveNearby}
        activePlacesResponse={activePlacesResponse}
        isRetainedFallback={isRetainedFallback}
        isEffectiveCached={isEffectiveCached}
        filterType={filterType}
        olaCount={olaPlaceMarkers.length}
        allCount={categoryCounts.all}
        nearbyRadius={nearbyRadius}
        onRetry={() => refetchNearby()}
        onShowAll={() => setFilterType("all")}
      />

      <UsageMonitorBar usage={config?.usage} />

      {initialSelectionMissing && initialSelectedPlaceId && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          <span>The selected place could not be matched in the current map results. You can browse nearby markers below or adjust the search radius.</span>
        </div>
      )}

      <PlaceDetailsPanel
        placeDetails={placeDetails}
        detailsLoading={detailsLoading}
        detailsError={detailsError}
        onClose={() => {
          setPlaceDetails(null);
          setDetailsError(null);
        }}
      />

      <RoutePlannerSection
        showRoute={showRoute}
        routeChoices={routeChoices}
        originId={originId}
        destinationId={destinationId}
        interactiveProfile={interactiveProfile}
        requestAlternatives={requestAlternatives}
        routeActive={routeActive}
        routeValidationError={routeValidationError}
        effectiveRouteLoading={effectiveRouteLoading}
        interactiveRouteErrorMsg={interactiveRouteErrorMsg}
        effectiveRoadRoute={effectiveRoadRoute}
        selectedAlternativeIdx={selectedAlternativeIdx}
        displayedDistanceKm={displayedDistanceKm}
        displayedDurationMins={displayedDurationMins}
        displayedSegments={displayedSegments}
        routeProfile={routeProfile}
        setupNote={config?.setup_note}
        onOriginChange={(val) => {
          setOriginId(val);
          setRouteValidationError(null);
        }}
        onDestinationChange={(val) => {
          setDestinationId(val);
          setRouteValidationError(null);
        }}
        onInteractiveProfileChange={(val) => {
          setInteractiveProfile(val);
          setRouteValidationError(null);
        }}
        onAlternativesChange={setRequestAlternatives}
        onClearRoute={() => {
          setRouteActive(false);
          setResolvedPair(null);
          setRouteValidationError(null);
        }}
        onCalculateInteractiveRoute={handleCalculateInteractiveRoute}
        onSelectAlternative={setSelectedAlternativeIdx}
        onRetryInteractiveRoute={() => refetchInteractiveRoute()}
        onRouteProfileChange={onRouteProfileChange}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 relative h-[360px] sm:h-[480px] lg:h-[520px] rounded-2xl overflow-hidden border border-sand-200 dark:border-navy-700 bg-sand-100 dark:bg-navy-900 shadow-soft">
          <OlaMapView
            apiKey={olaBrowserApiKey}
            styleUrl={config?.style_url}
            apiEnabled={config?.api_enabled !== false}
            destinationSlug={validDestinationSlug}
            center={center}
            destinationPin={destinationPin}
            filteredPlaceMarkers={syncedFilteredMarkers}
            boundsPoints={boundsPoints}
            selectedMarker={selectedMarker}
            onSelectMarker={(pt) => {
              setSelectedMarker(pt);
              setSelectedId(pt ? pt.id : null);
            }}
            reverseMode={reverseMode}
            onMapReverseClick={handleMapReverseClick}
            activeRouteGeometry={displayedGeometry}
            showWaypointLine={Boolean(showRoute && !effectiveRoadRoute?.available)}
            waypointPositions={waypointPositions}
            onUsageUpdated={() => refetchConfig()}
          />
        </div>

        <MappedPlacesSideList
          filteredPlaceMarkers={syncedFilteredMarkers}
          catalogMarkers={catalogMarkers}
          olaPlaceMarkers={olaPlaceMarkers}
          activePlacesResponse={activePlacesResponse}
          isEffectiveCached={isEffectiveCached}
          liveError={liveError}
          liveNearby={liveNearby}
          selectedId={selectedId}
          onSelectMarker={(pt) => {
            setSelectedId(pt.id);
            setSelectedMarker(pt);
          }}
          onInspectPlaceDetails={handleInspectPlaceDetails}
        />
      </div>

      {config?.setup_note && !showRoute && (
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>{config.setup_note}</span>
        </p>
      )}
    </div>
  );
}
