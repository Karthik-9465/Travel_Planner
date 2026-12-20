import { useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Route,
  Star,
  X,
} from "lucide-react";
import { formatDisplayAddress, mapsApi, normalizeExternalWebsite } from "../../api/services";
import type {
  OlaMapsUsageSummary,
  OlaNearbyResponse,
  PlaceDetailsItem,
  RouteCalculationResponse,
  RouteTravelMode,
} from "../../types";
import { Button } from "../common/Button";
import { Badge } from "../common/UiAtoms";
import type { MapMarkerPoint } from "./mapTypes";

export function CategoryFilterToolbar({
  categoryCounts,
  filterType,
  showRoute,
  center,
  onFilterChange,
}: {
  categoryCounts: Record<string, number>;
  filterType: string;
  showRoute: boolean;
  center: { latitude: number; longitude: number };
  onFilterChange: (next: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-1.5">
        {[
          { key: "all", label: `All (${categoryCounts.all})` },
          { key: "attraction", label: `Attractions (${categoryCounts.attraction})` },
          { key: "hotel", label: `Hotels (${categoryCounts.hotel})` },
          { key: "restaurant", label: `Restaurants (${categoryCounts.restaurant})` },
          { key: "cafe", label: `Cafes (${categoryCounts.cafe})` },
          ...(showRoute ? [{ key: "waypoint", label: `Itinerary Stops (${categoryCounts.waypoint})` }] : []),
          ...(categoryCounts.search > 0 ? [{ key: "search", label: `Search (${categoryCounts.search})` }] : []),
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => onFilterChange(tab.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              filterType === tab.key
                ? "bg-tealaccent-600 text-white border-tealaccent-600"
                : "border-slate-200 dark:border-navy-700 text-navy-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <span className="text-xs text-slate-500 flex items-center gap-1">
        <Navigation className="w-3.5 h-3.5 text-tealaccent-600" />
        {center.latitude.toFixed(4)}, {center.longitude.toFixed(4)}
      </span>
    </div>
  );
}

export function NearbyControlsBar({
  nearbyCategory,
  nearbyRadius,
  loadLiveNearby,
  liveLoading,
  onCategoryChange,
  onRadiusChange,
  onLoadOrRefresh,
}: {
  nearbyCategory: string;
  nearbyRadius: number;
  loadLiveNearby: boolean;
  liveLoading: boolean;
  onCategoryChange: (cat: string) => void;
  onRadiusChange: (radius: number) => void;
  onLoadOrRefresh: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 justify-start lg:justify-end">
      <select
        value={nearbyCategory}
        onChange={(e) => onCategoryChange(e.target.value)}
        className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
        aria-label="Ola Places category"
      >
        <option value="all">All Ola Places</option>
        <option value="attraction">Attractions</option>
        <option value="hotel">Hotels</option>
        <option value="restaurant">Restaurants</option>
        <option value="cafe">Cafes</option>
      </select>
      <select
        value={nearbyRadius}
        onChange={(e) => onRadiusChange(Number(e.target.value))}
        className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
        aria-label="Search radius"
      >
        <option value={1000}>1 km</option>
        <option value={3000}>3 km</option>
        <option value={5000}>5 km</option>
        <option value={10000}>10 km</option>
      </select>
      <Button type="button" size="sm" loading={liveLoading} onClick={onLoadOrRefresh}>
        <RefreshCw className="w-3.5 h-3.5" />
        {loadLiveNearby ? "Refresh Ola Places" : "Load Ola Places"}
      </Button>
    </div>
  );
}

export function NearbyStatusBanners({
  liveLoading,
  liveError,
  liveNearby,
  activePlacesResponse,
  isRetainedFallback,
  isEffectiveCached,
  filterType,
  olaCount,
  allCount,
  nearbyRadius,
  onRetry,
  onShowAll,
}: {
  liveLoading: boolean;
  liveError: unknown;
  liveNearby?: OlaNearbyResponse;
  activePlacesResponse: OlaNearbyResponse | null;
  isRetainedFallback: boolean;
  isEffectiveCached: boolean;
  filterType: string;
  olaCount: number;
  allCount: number;
  nearbyRadius: number;
  onRetry: () => void;
  onShowAll: () => void;
}) {
  return (
    <>
      {liveLoading && (
        <div className="rounded-xl bg-tealaccent-50/70 dark:bg-tealaccent-900/20 border border-tealaccent-200 dark:border-tealaccent-800 p-3 text-xs text-tealaccent-900 dark:text-tealaccent-200 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-tealaccent-600 shrink-0" />
          <span>Loading nearby places from Ola Maps Places API...</span>
        </div>
      )}
      {Boolean(liveError) && !liveLoading && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 p-3 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>
            Failed to fetch nearby places from Ola Maps Places API.
            {isRetainedFallback
              ? ` Retaining ${activePlacesResponse?.results.length || 0} previously cached places.`
              : ""}
          </span>
          <Button size="sm" variant="outline" onClick={onRetry} loading={liveLoading}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </Button>
        </div>
      )}
      {!liveLoading && liveNearby && !liveNearby.available && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 p-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {liveNearby.message || "Ola Maps nearby places search is currently unavailable."}
            {isRetainedFallback
              ? ` Retaining ${activePlacesResponse?.results.length || 0} previously cached Ola Places.`
              : ""}
          </span>
          <Button size="sm" variant="outline" onClick={onRetry} loading={liveLoading}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </Button>
        </div>
      )}
      {!liveLoading && activePlacesResponse && activePlacesResponse.available && activePlacesResponse.results.length > 0 && (
        <div className="rounded-xl bg-slate-50 dark:bg-navy-900/60 border border-slate-200 dark:border-navy-700 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isEffectiveCached ? "navy" : "teal"}>
              {isEffectiveCached ? "Cached Ola Places" : "Live Ola Places"}
            </Badge>
            <span className="text-slate-600 dark:text-slate-300">
              {isEffectiveCached
                ? `Showing ${activePlacesResponse.results.length} cached Ola Places`
                : `Loaded ${activePlacesResponse.results.length} live Ola Places`}
              {filterType !== "all" ? ` (${olaCount} matching "${filterType}" filter)` : ""}
              {activePlacesResponse.message ? ` — ${activePlacesResponse.message}` : ""}
            </span>
            {filterType !== "all" && (
              <button
                type="button"
                onClick={onShowAll}
                className="text-tealaccent-700 dark:text-tealaccent-400 font-semibold underline"
              >
                Show All ({allCount})
              </button>
            )}
          </div>
          <Button size="sm" variant="outline" onClick={onRetry} loading={liveLoading}>
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
        </div>
      )}
      {!liveLoading && liveNearby && liveNearby.available && liveNearby.results.length === 0 && (
        <div className="rounded-xl bg-slate-50 dark:bg-navy-900/60 border border-slate-200 dark:border-navy-700 p-3 text-xs text-slate-600 dark:text-slate-300">
          {liveNearby.message ||
            `No nearby Ola Maps places matched within ${Math.round(nearbyRadius / 1000)} km for this category.`}
        </div>
      )}
    </>
  );
}

export function PlaceDetailsPanel({
  placeDetails,
  detailsLoading,
  detailsError,
  onClose,
}: {
  placeDetails: PlaceDetailsItem | null;
  detailsLoading: boolean;
  detailsError: string | null;
  onClose: () => void;
}) {
  if (!detailsLoading && !detailsError && !placeDetails) return null;

  return (
    <div className="rounded-xl border border-tealaccent-200 dark:border-tealaccent-800 bg-white dark:bg-navy-900 p-4 text-xs space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="font-bold text-sm text-navy-900 dark:text-white">
            {placeDetails ? placeDetails.name : "Ola Place Details"}
          </h4>
          {placeDetails?.formatted_address && (
            <p className="text-slate-500">{formatDisplayAddress(placeDetails.formatted_address)}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close place details"
          className="p-1 text-slate-400 hover:text-navy-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {detailsLoading && (
        <p className="flex items-center gap-2 text-slate-500">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-tealaccent-600" /> Loading Ola Place Details...
        </p>
      )}
      {detailsError && <p className="text-rose-600">{detailsError}</p>}
      {placeDetails && !detailsLoading && (() => {
        const safeWebsite = normalizeExternalWebsite(placeDetails.website);
        const safePhone =
          placeDetails.phone && formatDisplayAddress(placeDetails.phone) !== "Address unavailable"
            ? placeDetails.phone.trim()
            : null;
        return (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            {placeDetails.rating != null && placeDetails.rating > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                {placeDetails.rating.toFixed(1)}
                {placeDetails.user_rating_count != null && placeDetails.user_rating_count > 0
                  ? ` (${placeDetails.user_rating_count})`
                  : ""}
              </span>
            )}
            {safePhone && (
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Phone className="w-3 h-3" /> {safePhone}
              </span>
            )}
            {safeWebsite ? (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-tealaccent-600 hover:underline"
              >
                <Globe className="w-3 h-3" /> Website <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Globe className="w-3 h-3" /> Website unavailable
              </span>
            )}
          </div>
          {placeDetails.photo_urls && placeDetails.photo_urls.length > 0 && (
            <div className="flex gap-2 overflow-x-auto py-1">
              {placeDetails.photo_urls.slice(0, 3).map((photoRef) => (
                <img
                  key={photoRef}
                  src={mapsApi.placePhotoUrl(photoRef, 400)}
                  alt={placeDetails.name}
                  className="h-24 w-36 object-cover rounded-lg border border-slate-200 dark:border-navy-700 shrink-0"
                />
              ))}
            </div>
          )}
          {placeDetails.opening_hours && placeDetails.opening_hours.length > 0 && (
            <details className="text-[11px] text-slate-500">
              <summary className="cursor-pointer inline-flex items-center gap-1 font-medium text-navy-800 dark:text-slate-200">
                <Clock className="w-3 h-3" /> Opening Hours
              </summary>
              <ul className="mt-1 space-y-0.5 pl-4">
                {placeDetails.opening_hours.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
        );
      })()}
    </div>
  );
}

export function RoutePlannerSection({
  showRoute,
  routeChoices,
  originId,
  destinationId,
  interactiveProfile,
  requestAlternatives,
  routeActive,
  routeValidationError,
  effectiveRouteLoading,
  interactiveRouteErrorMsg,
  effectiveRoadRoute,
  selectedAlternativeIdx,
  displayedDistanceKm,
  displayedDurationMins,
  displayedSegments,
  routeProfile,
  setupNote,
  onOriginChange,
  onDestinationChange,
  onInteractiveProfileChange,
  onAlternativesChange,
  onClearRoute,
  onCalculateInteractiveRoute,
  onSelectAlternative,
  onRetryInteractiveRoute,
  onRouteProfileChange,
}: {
  showRoute: boolean;
  routeChoices: MapMarkerPoint[];
  originId: string;
  destinationId: string;
  interactiveProfile: RouteTravelMode;
  requestAlternatives: boolean;
  routeActive: boolean;
  routeValidationError: string | null;
  effectiveRouteLoading: boolean;
  interactiveRouteErrorMsg: string | null;
  effectiveRoadRoute?: RouteCalculationResponse | null;
  selectedAlternativeIdx: number;
  displayedDistanceKm?: number | null;
  displayedDurationMins?: number | null;
  displayedSegments?: RouteCalculationResponse["segments"];
  routeProfile?: RouteTravelMode;
  setupNote?: string | null;
  onOriginChange: (val: string) => void;
  onDestinationChange: (val: string) => void;
  onInteractiveProfileChange: (val: RouteTravelMode) => void;
  onAlternativesChange: (val: boolean) => void;
  onClearRoute: () => void;
  onCalculateInteractiveRoute: () => void;
  onSelectAlternative: (idx: number) => void;
  onRetryInteractiveRoute: () => void;
  onRouteProfileChange?: (profile: RouteTravelMode) => void;
}) {
  const [stepsExpanded, setStepsExpanded] = useState(true);
  const allSteps = displayedSegments ? displayedSegments.flatMap((s) => s.steps || []) : [];

  const handleSwap = () => {
    if (!originId || !destinationId || originId === destinationId) return;
    onOriginChange(destinationId);
    onDestinationChange(originId);
  };

  return (
    <div className="space-y-3">
      {!showRoute && routeChoices.length >= 2 && (
        <div className="card-surface p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-forest-800 text-amberaccent-400 flex items-center justify-center shadow-sm">
                <Route className="w-4 h-4" />
              </span>
              <div>
                <h3 className="font-display font-bold text-sm text-forest-800 dark:text-white leading-tight">
                  Road Route Planner
                </h3>
                <p className="text-[11px] text-mutedslate">Powered by Ola Maps Directions</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 text-mutedslate dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={requestAlternatives}
                  onChange={(e) => onAlternativesChange(e.target.checked)}
                  className="rounded border-sand-300 text-tealaccent-600 focus:ring-tealaccent-500/30"
                />
                Alternative routes
              </label>
              {routeActive && (
                <button
                  type="button"
                  onClick={onClearRoute}
                  className="text-xs font-semibold text-mutedslate hover:text-rose-600 transition-colors"
                >
                  Clear Route
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
            <div className="lg:col-span-4 space-y-1">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-mutedslate">
                <span className="w-2 h-2 rounded-full bg-tealaccent-600" /> Origin
              </span>
              <select
                aria-label="Route origin"
                value={originId}
                onChange={(e) => onOriginChange(e.target.value)}
                className="w-full input-field py-2 text-xs"
              >
                {routeChoices.map((pt) => (
                  <option key={`orig-${pt.id}`} value={pt.id}>
                    From: {pt.name} ({pt.type})
                  </option>
                ))}
              </select>
            </div>

            <div className="hidden lg:flex lg:col-span-1 justify-center pb-1">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap origin and destination"
                title="Swap origin and destination"
                className="w-9 h-9 rounded-full border border-sand-200 dark:border-navy-700 bg-sand-50 dark:bg-navy-900 text-forest-800 dark:text-slate-200 hover:bg-forest-800 hover:text-white hover:border-forest-800 flex items-center justify-center transition-colors"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="lg:col-span-4 space-y-1">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-mutedslate">
                <span className="w-2 h-2 rounded-full bg-amberaccent-500" /> Destination
              </span>
              <select
                aria-label="Route destination"
                value={destinationId}
                onChange={(e) => onDestinationChange(e.target.value)}
                className="w-full input-field py-2 text-xs"
              >
                {routeChoices.map((pt) => (
                  <option key={`dest-${pt.id}`} value={pt.id}>
                    To: {pt.name} ({pt.type})
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-2">
              <div className="flex-1 space-y-1">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-mutedslate">
                  Mode
                </span>
                <select
                  aria-label="Travel mode"
                  value={interactiveProfile}
                  onChange={(e) => onInteractiveProfileChange(e.target.value as RouteTravelMode)}
                  className="w-full input-field py-2 text-xs"
                >
                  <option value="driving">Driving (driving)</option>
                  <option value="two_wheeler">Two-Wheeler (two_wheeler)</option>
                  <option value="walking">Walking (walking)</option>
                  <option value="cycling">Cycling (cycling)</option>
                </select>
              </div>
              <Button
                type="button"
                size="sm"
                className="sm:self-end lg:self-stretch xl:self-end py-2.5 rounded-xl shrink-0"
                loading={effectiveRouteLoading}
                onClick={onCalculateInteractiveRoute}
              >
                <Route className="w-3.5 h-3.5" />
                {routeActive ? "Update Route" : "Get Ola Route"}
              </Button>
            </div>
          </div>

          {routeValidationError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800/50 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {routeValidationError}
            </div>
          )}
        </div>
      )}

      {(showRoute || routeActive) && (
        <div className="card-surface p-4 space-y-3 text-xs bg-white dark:bg-navy-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {effectiveRouteLoading ? (
              <span className="flex items-center gap-2 text-mutedslate">
                <Loader2 className="w-4 h-4 animate-spin text-tealaccent-600" />
                Calculating route via Ola Maps Directions API...
              </span>
            ) : interactiveRouteErrorMsg && !showRoute ? (
              <div className="flex flex-wrap items-center justify-between gap-2 w-full text-rose-800 dark:text-rose-300">
                <span>{interactiveRouteErrorMsg}</span>
                <Button size="sm" variant="outline" onClick={onRetryInteractiveRoute}>
                  <RefreshCw className="w-3.5 h-3.5" /> Retry
                </Button>
              </div>
            ) : effectiveRoadRoute?.available &&
              displayedDistanceKm != null &&
              displayedDistanceKm > 0 &&
              displayedDurationMins != null &&
              displayedDurationMins > 0 ? (
              <div className="w-full space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-mutedslate block">
                        Distance
                      </span>
                      <span className="font-display text-xl font-extrabold text-forest-800 dark:text-white">
                        {displayedDistanceKm} km
                      </span>
                    </div>
                    <div className="h-7 w-px bg-sand-200 dark:bg-navy-700" />
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-mutedslate block">
                        Est. Duration
                      </span>
                      <span className="font-display text-xl font-extrabold text-tealaccent-600 dark:text-amberaccent-400">
                        Est. {displayedDurationMins} mins
                      </span>
                    </div>
                    <div className="h-7 w-px bg-sand-200 dark:bg-navy-700 hidden sm:block" />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="navy">
                        Ola Route ({effectiveRoadRoute.travel_mode || effectiveRoadRoute.profile})
                      </Badge>
                      <Badge variant={effectiveRoadRoute.cached ? "neutral" : "teal"}>
                        {effectiveRoadRoute.cached ? "Cached Ola Routes" : "Live Ola Routes"}
                      </Badge>
                    </div>
                  </div>

                  {allSteps.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setStepsExpanded((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-sand-200 dark:border-navy-700 bg-sand-50 dark:bg-navy-900 text-xs font-semibold text-forest-800 dark:text-slate-200 hover:border-tealaccent-300 transition-colors"
                    >
                      <span>{stepsExpanded ? "Hide" : "Show"} Steps ({allSteps.length})</span>
                      {stepsExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                {effectiveRoadRoute.alternative_routes && effectiveRoadRoute.alternative_routes.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-sand-200/80 dark:border-navy-700">
                    <button
                      type="button"
                      onClick={() => onSelectAlternative(0)}
                      className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors ${
                        selectedAlternativeIdx === 0
                          ? "bg-forest-800 text-white border-forest-800 dark:bg-tealaccent-600 dark:border-tealaccent-600"
                          : "border-sand-200 dark:border-navy-700 hover:border-tealaccent-300"
                      }`}
                    >
                      Primary ({effectiveRoadRoute.distance_km} km • {effectiveRoadRoute.duration_minutes}m)
                    </button>
                    {effectiveRoadRoute.alternative_routes.map((alt, idx) => (
                      <button
                        key={alt.index ?? idx}
                        type="button"
                        onClick={() => onSelectAlternative(idx + 1)}
                        className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors ${
                          selectedAlternativeIdx === idx + 1
                            ? "bg-forest-800 text-white border-forest-800 dark:bg-tealaccent-600 dark:border-tealaccent-600"
                            : "border-sand-200 dark:border-navy-700 hover:border-tealaccent-300"
                        }`}
                      >
                        Alt {idx + 1} ({alt.distance_km} km • {alt.duration_minutes}m)
                      </button>
                    ))}
                  </div>
                )}

                {allSteps.length > 0 && stepsExpanded && (
                  <ol className="divide-y divide-sand-200/70 dark:divide-navy-700 max-h-48 overflow-y-auto rounded-xl border border-sand-200/80 dark:border-navy-700 bg-sand-50/70 dark:bg-navy-900/50">
                    {allSteps.map((st, idx) => (
                      <li key={`${idx}-${st.instruction}`} className="flex items-start gap-2.5 px-3 py-2 text-[11px]">
                        <span className="w-5 h-5 rounded-full bg-forest-800/10 dark:bg-tealaccent-700/30 text-forest-800 dark:text-amberaccent-400 font-bold flex items-center justify-center shrink-0 mt-0.5 text-[10px]">
                          {idx + 1}
                        </span>
                        <span className="flex-1 text-charcoal dark:text-slate-200 leading-relaxed">
                          {st.instruction}
                        </span>
                        <span className="text-mutedslate whitespace-nowrap font-medium">
                          {st.distance_meters >= 1000
                            ? `${(st.distance_meters / 1000).toFixed(1)} km`
                            : `${Math.round(st.distance_meters)} m`}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                <span className="text-mutedslate">
                  {effectiveRoadRoute?.available
                    ? "Ola Maps did not return a valid route distance and duration for these locations."
                    : effectiveRoadRoute?.message ||
                      setupNote ||
                      "Showing straight-line itinerary waypoint sequence (Ola Maps Directions requires OLA_MAPS_API_KEY and >= 2 waypoints)."}
                </span>
                {!showRoute && effectiveRoadRoute && (
                  <Button size="sm" variant="outline" onClick={onRetryInteractiveRoute}>
                    <RefreshCw className="w-3.5 h-3.5" /> Retry
                  </Button>
                )}
              </div>
            )}

            {showRoute && onRouteProfileChange && (
              <select
                value={routeProfile || "driving"}
                onChange={(e) => onRouteProfileChange(e.target.value as RouteTravelMode)}
                className="input-field py-1.5 text-xs"
              >
                <option value="driving">Driving</option>
                <option value="two_wheeler">Two-Wheeler</option>
                <option value="walking">Walking</option>
                <option value="cycling">Cycling</option>
              </select>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function MappedPlacesSideList({
  filteredPlaceMarkers,
  catalogMarkers,
  olaPlaceMarkers,
  activePlacesResponse,
  isEffectiveCached,
  liveError,
  liveNearby,
  selectedId,
  onSelectMarker,
  onInspectPlaceDetails,
}: {
  filteredPlaceMarkers: MapMarkerPoint[];
  catalogMarkers: MapMarkerPoint[];
  olaPlaceMarkers: MapMarkerPoint[];
  activePlacesResponse: OlaNearbyResponse | null;
  isEffectiveCached: boolean;
  liveError: unknown;
  liveNearby?: OlaNearbyResponse;
  selectedId: string | null;
  onSelectMarker: (pt: MapMarkerPoint) => void;
  onInspectPlaceDetails: (placeId: string) => void;
}) {
  return (
    <div className="card-surface flex flex-col max-h-[520px] lg:h-[520px] overflow-hidden">
      <div className="px-4 py-3 border-b border-sand-200/80 dark:border-navy-700 bg-sand-50/70 dark:bg-navy-900/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <h4 className="font-display text-xs font-bold uppercase tracking-wider text-forest-800 dark:text-white">
          Mapped Places ({filteredPlaceMarkers.length})
        </h4>
        <div className="flex flex-wrap items-center gap-1.5">
          {activePlacesResponse?.available && (
            <Badge variant={isEffectiveCached ? "navy" : "teal"}>
              {isEffectiveCached
                ? `Cached Ola +${olaPlaceMarkers.length}`
                : `Ola Places +${olaPlaceMarkers.length}`}
            </Badge>
          )}
          {!activePlacesResponse?.available && (Boolean(liveError) || (liveNearby && !liveNearby.available)) && (
            <Badge variant="amber">Unavailable</Badge>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">

      {filteredPlaceMarkers.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">No markers match the selected category.</p>
      ) : (
        <>
          {catalogMarkers.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Database Catalog ({catalogMarkers.length})
              </p>
              {catalogMarkers.map((pt) => (
                <div
                  key={pt.id}
                  onClick={() => onSelectMarker(pt)}
                  className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                    selectedId === pt.id
                      ? "border-tealaccent-500 bg-tealaccent-50/70 dark:bg-tealaccent-700/20"
                      : "border-slate-100 dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-700/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-navy-900 dark:text-white flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-tealaccent-600 shrink-0" />
                      {pt.name}
                    </span>
                    <Badge variant="neutral">Database Catalog</Badge>
                  </div>
                  <p className="text-slate-500 mt-1">
                    {pt.category || pt.subtitle} ({pt.type})
                  </p>
                  {pt.address && <p className="text-[11px] text-slate-400 truncate">{formatDisplayAddress(pt.address)}</p>}
                </div>
              ))}
            </div>
          )}

          {olaPlaceMarkers.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-navy-700">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-tealaccent-600">
                {isEffectiveCached
                  ? `Cached Ola Places (${olaPlaceMarkers.length})`
                  : `Live Ola Places (${olaPlaceMarkers.length})`}
              </p>
              {olaPlaceMarkers.map((pt) => (
                <div
                  key={pt.id}
                  onClick={() => onSelectMarker(pt)}
                  className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                    selectedId === pt.id
                      ? "border-tealaccent-500 bg-tealaccent-50/70 dark:bg-tealaccent-700/20"
                      : "border-slate-100 dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-700/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-navy-900 dark:text-white flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-tealaccent-600 shrink-0" />
                      {pt.name}
                    </span>
                    <Badge variant={pt.isCached ? "navy" : "teal"}>
                      {pt.isCached ? "Cached Ola" : "Ola Places"}
                    </Badge>
                  </div>
                  <p className="text-slate-500 mt-1">
                    {pt.category || pt.subtitle} ({pt.type})
                    {pt.rating != null && pt.rating > 0 ? ` • ★ ${pt.rating.toFixed(1)}` : ""}
                    {pt.metadata?.distance_meters && Number.isFinite(Number(pt.metadata.distance_meters))
                      ? ` • ${
                          Number(pt.metadata.distance_meters) >= 1000
                            ? `${(Number(pt.metadata.distance_meters) / 1000).toFixed(1)} km`
                            : `${Math.round(Number(pt.metadata.distance_meters))} m`
                        }`
                      : ""}
                  </p>
                  {pt.address && <p className="text-[11px] text-slate-400 truncate">{formatDisplayAddress(pt.address)}</p>}
                  {pt.place_id && pt.source === "ola_places" && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspectPlaceDetails(pt.place_id!);
                      }}
                      className="mt-1.5 text-[11px] font-semibold text-tealaccent-600 hover:underline"
                    >
                      View Place Details
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
      </div>
    </div>
  );
}

export function UsageMonitorBar({ usage }: { usage?: OlaMapsUsageSummary }) {
  if (!usage) return null;
  const totalCalls = Object.values(usage.counters || {}).reduce((acc, v) => acc + v, 0);
  if (!usage.warning_buckets?.length && totalCalls === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50/70 dark:bg-navy-900/50 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
      <span>
        Ola Maps Monthly Usage ({usage.month}): <strong>{totalCalls}</strong> tracked requests (soft limit{" "}
        {usage.monthly_soft_limit.toLocaleString()}/API).
      </span>
      {usage.warning_buckets.length > 0 && (
        <Badge variant="amber">Approaching limit: {usage.warning_buckets.join(", ")}</Badge>
      )}
    </div>
  );
}
