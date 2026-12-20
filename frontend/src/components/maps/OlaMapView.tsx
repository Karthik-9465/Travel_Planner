import { useEffect, useRef, useState } from "react";
import { OlaMaps } from "olamaps-web-sdk";
import { AlertCircle, Loader2, MapPin } from "lucide-react";
import { mapsApi } from "../../api/services";
import type { MapMarkerPoint } from "./mapTypes";
import { OlaMapMarkers } from "./OlaMapMarkers";
import { OlaMapRoute } from "./OlaMapRoute";

const DEFAULT_OLA_STYLE =
  "https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json";

function sanitizeErrorUrl(rawUrl: unknown): string | undefined {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return undefined;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.searchParams.has("api_key")) {
      parsed.searchParams.set("api_key", "[REDACTED]");
    }
    return parsed.toString();
  } catch {
    return rawUrl.replace(/([?&]api_key=)[^&]*/gi, "$1[REDACTED]");
  }
}

function extractTileCoords(url?: string): string | undefined {
  if (!url) return undefined;
  const match = url.match(/\/(\d+)\/(\d+)\/(\d+)\.pbf(?:$|[?#])/i);
  return match ? `${match[1]}/${match[2]}/${match[3]}` : undefined;
}

/**
 * Adds safe null fallbacks for known Ola Maps vector style numeric expressions
 * (e.g., z14+ `poi` features omit `pop` while carrying `popularity`, causing
 * MapLibre GL 5.12 `["-", ["get", "pop"]]` to throw a null-number error).
 */
export function patchNullableOlaStyleExpressions(map: any): string[] {
  const patched: string[] = [];
  if (!map || typeof map.getLayer !== "function" || typeof map.setLayoutProperty !== "function") {
    return patched;
  }

  try {
    if (map.getLayer("poi")) {
      map.setLayoutProperty("poi", "symbol-sort-key", [
        "-",
        ["coalesce", ["get", "pop"], ["get", "popularity"], 0],
      ]);
      patched.push("poi.symbol-sort-key");
    }
    if (map.getLayer("poi_tbt")) {
      map.setLayoutProperty("poi_tbt", "symbol-sort-key", [
        "coalesce",
        ["get", "pop"],
        ["get", "popularity"],
        0,
      ]);
      patched.push("poi_tbt.symbol-sort-key");
    }
    if (map.getLayer("road_crossing")) {
      map.setLayoutProperty("road_crossing", "icon-rotate", [
        "to-number",
        ["get", "angle"],
        0,
      ]);
      patched.push("road_crossing.icon-rotate");
    }
  } catch (err: any) {
    console.warn("[OlaMaps style patch warning]", err?.message || "Failed to patch nullable style expressions");
  }

  return patched;
}

function isWebGLSupported(): boolean {
  try {
    if (typeof document === "undefined" || typeof window === "undefined") return true;
    if (!window.WebGLRenderingContext) return true;
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl")
    );
  } catch {
    return false;
  }
}

export function OlaMapView({
  apiKey,
  styleUrl,
  apiEnabled = true,
  destinationSlug,
  center,
  destinationPin,
  filteredPlaceMarkers,
  boundsPoints,
  selectedMarker,
  onSelectMarker,
  reverseMode,
  onMapReverseClick,
  activeRouteGeometry,
  showWaypointLine,
  waypointPositions,
  onUsageUpdated,
}: {
  apiKey: string;
  styleUrl?: string;
  apiEnabled?: boolean;
  destinationSlug?: string;
  center: { name: string; latitude: number; longitude: number };
  destinationPin: MapMarkerPoint;
  filteredPlaceMarkers: MapMarkerPoint[];
  boundsPoints: MapMarkerPoint[];
  selectedMarker: MapMarkerPoint | null;
  onSelectMarker: (pt: MapMarkerPoint | null) => void;
  reverseMode: boolean;
  onMapReverseClick: (lat: number, lon: number) => void;
  activeRouteGeometry: [number, number][] | null;
  showWaypointLine: boolean;
  waypointPositions: [number, number][];
  onUsageUpdated?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const olaSdkRef = useRef<OlaMaps | null>(null);
  const mapInstanceRef = useRef<any>(null);

  const [mapReady, setMapReady] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [limitBlockedMsg, setLimitBlockedMsg] = useState<string | null>(null);

  const reverseModeRef = useRef(reverseMode);
  const onReverseRef = useRef(onMapReverseClick);
  const onSelectRef = useRef(onSelectMarker);

  useEffect(() => {
    reverseModeRef.current = reverseMode;
  }, [reverseMode]);

  useEffect(() => {
    onReverseRef.current = onMapReverseClick;
  }, [onMapReverseClick]);

  useEffect(() => {
    onSelectRef.current = onSelectMarker;
  }, [onSelectMarker]);

  const effectiveStyle =
    (styleUrl || import.meta.env.VITE_OLA_MAPS_STYLE_URL || DEFAULT_OLA_STYLE).trim() ||
    DEFAULT_OLA_STYLE;

  useEffect(() => {
    if (!apiKey || !apiEnabled || !containerRef.current) return;

    let cancelled = false;
    let mountedMap: any = null;

    const bootMap = async () => {
      setSdkError(null);
      setLimitBlockedMsg(null);
      setMapReady(false);

      try {
        const trackRes = await mapsApi.trackMapLoad(destinationSlug);
        if (cancelled) return;
        onUsageUpdated?.();
        if (!trackRes.allowed) {
          setLimitBlockedMsg(
            trackRes.message || "Configured monthly limit for Ola Maps dynamic map loads was reached."
          );
          return;
        }
      } catch {
        // Proceed if usage tracking endpoint is momentarily unreachable; backend API caps remain enforced server-side.
      }

      if (cancelled || !containerRef.current) return;

      if (!isWebGLSupported()) {
        setSdkError("WebGL is not supported or is disabled in this browser. Enable hardware acceleration/WebGL to render Ola Maps.");
        return;
      }

      try {
        const ola = new OlaMaps({ apiKey });
        olaSdkRef.current = ola;

        const initializedMap = await ola.init({
          style: effectiveStyle,
          container: containerRef.current,
          center: [center.longitude, center.latitude],
          zoom: 12,
        });

        if (cancelled) {
          try {
            initializedMap?.remove?.();
          } catch {
            // ignore cleanup failures
          }
          return;
        }

        mountedMap = initializedMap;
        mapInstanceRef.current = initializedMap;

        try {
          if (typeof ola.addNavigationControls === "function" && typeof initializedMap.addControl === "function") {
            initializedMap.addControl(ola.addNavigationControls({ showCompass: true }), "top-right");
          }
        } catch {
          // optional navigation controls
        }

        if (typeof initializedMap.on === "function") {
          let styleLoaded = false;
          let expressionsPatched = false;
          const loggedErrorKeys = new Set<string>();

          const ensureStyleExpressionsPatched = () => {
            if (expressionsPatched) return;
            expressionsPatched = true;
            patchNullableOlaStyleExpressions(initializedMap);
          };

          initializedMap.on("style.load", () => {
            styleLoaded = true;
            ensureStyleExpressionsPatched();
          });
          initializedMap.on("load", () => {
            styleLoaded = true;
            ensureStyleExpressionsPatched();
            if (!cancelled) setMapReady(true);
          });
          initializedMap.on("error", (ev: any) => {
            if (cancelled) return;
            const errObj = ev?.error;
            const status = typeof errObj?.status === "number" ? errObj.status : undefined;
            const message =
              typeof errObj?.message === "string"
                ? errObj.message
                : typeof ev?.message === "string"
                  ? ev.message
                  : "Unknown map rendering error";
            const safeUrl = sanitizeErrorUrl(errObj?.url || ev?.url);
            const tileCoords = extractTileCoords(safeUrl);
            const sourceId = typeof ev?.sourceId === "string" ? ev.sourceId : undefined;

            const dedupeKey = `${sourceId || ""}|${status || ""}|${tileCoords || safeUrl || ""}|${message}`;
            if (!loggedErrorKeys.has(dedupeKey)) {
              loggedErrorKeys.add(dedupeKey);
              // Always log sanitized diagnostic details without exposing api_key
              console.warn("[OlaMaps error]", {
                status,
                sourceId,
                tileCoords,
                message,
                url: safeUrl,
                styleLoaded,
              });
            }

            if (errObj?.name === "AbortError" || message.toLowerCase().includes("abort")) {
              return;
            }

            if (status === 403 || status === 401) {
              setSdkError(
                `Ola Maps rejected vector tiles (HTTP ${status}${safeUrl ? ` at ${safeUrl}` : ""}). Verify VITE_OLA_MAPS_API_KEY and Allowed Domains in Krutrim Cloud Console include ${window.location.origin}.`
              );
              return;
            }

            // Only replace the map canvas on fatal pre-style-load failures; keep the map visible for non-fatal tile/sprite/glyph warnings.
            const isStyleFailure =
              !styleLoaded &&
              (Boolean(safeUrl && safeUrl.includes("style.json")) ||
                message.toLowerCase().includes("style") ||
                message.toLowerCase().includes("webgl"));
            if (isStyleFailure) {
              setSdkError(
                `Ola Maps failed to load map style${status ? ` (HTTP ${status})` : ""}: ${message}${safeUrl ? ` [${safeUrl}]` : ""}`
              );
            }
          });
          initializedMap.on("click", (ev: any) => {
            if (reverseModeRef.current && ev?.lngLat) {
              onReverseRef.current(ev.lngLat.lat, ev.lngLat.lng);
            } else {
              onSelectRef.current(null);
            }
          });
        } else {
          setMapReady(true);
        }
      } catch (err: any) {
        if (!cancelled) {
          const msg = typeof err?.message === "string" ? err.message : "Unknown initialization error";
          console.warn("[OlaMaps init error]", msg);
          setSdkError(`Failed to initialize Ola Maps Web SDK: ${msg}`);
        }
      }
    };

    bootMap();

    return () => {
      cancelled = true;
      setMapReady(false);
      if (mountedMap && typeof mountedMap.remove === "function") {
        try {
          mountedMap.remove();
        } catch {
          // ignore unmount cleanup error
        }
      }
      mapInstanceRef.current = null;
      olaSdkRef.current = null;
    };
  }, [apiKey, apiEnabled, effectiveStyle, destinationSlug, center.latitude, center.longitude]);

  // Fit bounds smoothly to visible markers or active road route
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;

    const coords: [number, number][] = [];
    boundsPoints.forEach((pt) => {
      if (Number.isFinite(pt.latitude) && Number.isFinite(pt.longitude)) {
        coords.push([pt.longitude, pt.latitude]);
      }
    });
    if (activeRouteGeometry && activeRouteGeometry.length > 0) {
      activeRouteGeometry.forEach(([lat, lng]) => {
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          coords.push([lng, lat]);
        }
      });
    }

    try {
      if (coords.length >= 2 && OlaMaps.LngLatBounds && typeof map.fitBounds === "function") {
        const bounds = new OlaMaps.LngLatBounds();
        coords.forEach((c) => bounds.extend(c));
        map.fitBounds(bounds, { padding: 44, maxZoom: 15, duration: 400 });
      } else if (coords.length === 1 && typeof map.setCenter === "function") {
        map.setCenter(coords[0]);
        map.setZoom?.(13);
      }
    } catch {
      // ignore bounds error in mocked/headless DOM
    }
  }, [mapReady, boundsPoints, activeRouteGeometry]);

  if (!apiKey) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center space-y-2 text-xs">
        <MapPin className="w-8 h-8 text-amber-600" />
        <h4 className="font-semibold text-sm text-navy-900 dark:text-white">
          Ola Maps Browser API Key Required
        </h4>
        <p className="max-w-md text-slate-600 dark:text-slate-300">
          Interactive map rendering is unavailable because{" "}
          <code className="font-mono">VITE_OLA_MAPS_API_KEY</code> is not configured in{" "}
          <code className="font-mono">frontend/.env</code>. Add your Ola Maps credential and restart Vite.
        </p>
        <p className="text-[11px] text-slate-500">
          Destination coordinates: {center.name} ({center.latitude.toFixed(4)}, {center.longitude.toFixed(4)})
        </p>
      </div>
    );
  }

  if (!apiEnabled || limitBlockedMsg) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center space-y-2 text-xs bg-amber-50 dark:bg-navy-900 text-amber-900 dark:text-amber-200">
        <AlertCircle className="w-8 h-8 text-amber-600" />
        <h4 className="font-semibold text-sm">Ola Maps Loading Paused</h4>
        <p className="max-w-md">
          {limitBlockedMsg ||
            "External Ola Maps API usage is disabled via OLA_MAPS_ENABLE_API=False in backend/.env."}
        </p>
      </div>
    );
  }

  if (sdkError) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center space-y-2 text-xs bg-rose-50 dark:bg-navy-900 text-rose-900 dark:text-rose-200">
        <AlertCircle className="w-7 h-7 text-rose-600" />
        <p className="font-semibold">Ola Maps SDK Error</p>
        <p className="max-w-md">{sdkError}</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      {!mapReady && (
        <div className="absolute inset-0 z-10 bg-white/75 dark:bg-navy-900/75 flex items-center justify-center text-xs gap-2 pointer-events-none">
          <Loader2 className="w-4 h-4 animate-spin text-tealaccent-600" /> Loading Ola Maps...
        </div>
      )}
      <div
        ref={containerRef}
        data-testid="ola-map-container"
        aria-label={`Interactive Ola Map for ${center.name}`}
        className="w-full h-full"
      />
      <OlaMapMarkers
        olaMaps={olaSdkRef.current}
        map={mapInstanceRef.current}
        mapReady={mapReady}
        destinationPin={destinationPin}
        filteredPlaceMarkers={filteredPlaceMarkers}
        selectedMarker={selectedMarker}
        onSelectMarker={onSelectMarker}
      />
      <OlaMapRoute
        map={mapInstanceRef.current}
        mapReady={mapReady}
        activeRouteGeometry={activeRouteGeometry}
        showWaypointLine={showWaypointLine}
        waypointPositions={waypointPositions}
      />
    </div>
  );
}
