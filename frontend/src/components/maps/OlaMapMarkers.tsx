import { useEffect, useRef } from "react";
import type { OlaMaps } from "olamaps-web-sdk";
import { PIN_STYLES, escapeHtml, type MapMarkerPoint } from "./mapTypes";

export function OlaMapMarkers({
  olaMaps,
  map,
  mapReady,
  destinationPin,
  filteredPlaceMarkers,
  selectedMarker,
  onSelectMarker,
}: {
  olaMaps: OlaMaps | null;
  map: any;
  mapReady: boolean;
  destinationPin: MapMarkerPoint;
  filteredPlaceMarkers: MapMarkerPoint[];
  selectedMarker: MapMarkerPoint | null;
  onSelectMarker: (pt: MapMarkerPoint | null) => void;
}) {
  const markerInstancesRef = useRef<Map<string, any>>(new Map());
  const onSelectRef = useRef(onSelectMarker);

  useEffect(() => {
    onSelectRef.current = onSelectMarker;
  }, [onSelectMarker]);

  useEffect(() => {
    if (!olaMaps || !map || !mapReady) return;

    // Clean up previous markers before rendering current filtered set
    markerInstancesRef.current.forEach((m) => {
      try {
        m.remove();
      } catch {
        // ignore removal failure
      }
    });
    markerInstancesRef.current.clear();

    const allPins: MapMarkerPoint[] = [destinationPin, ...filteredPlaceMarkers];

    allPins.forEach((pt, idx) => {
      if (!Number.isFinite(pt.latitude) || !Number.isFinite(pt.longitude)) return;

      const style = PIN_STYLES[pt.type] || PIN_STYLES.attraction;
      const badge = pt.type === "waypoint" ? String(idx) : style.label;

      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", pt.name);
      el.setAttribute("data-marker-id", pt.id);
      el.setAttribute("data-lat", String(pt.latitude));
      el.setAttribute("data-lng", String(pt.longitude));
      el.style.cssText = `background:${style.bg};color:#ffffff;width:28px;height:28px;border-radius:9999px;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;cursor:pointer;padding:0;`;
      el.textContent = badge.slice(0, 2);

      const sourceLabel =
        pt.id === destinationPin.id
          ? "Destination Coordinate Anchor"
          : pt.data_origin === "external_live"
            ? pt.isCached
              ? `Cached (${pt.source || "ola_places"})`
              : `Live (${pt.source || "ola_places"})`
            : "Database Catalog";

      const popupHtml = `
        <div style="font-size:12px;max-width:220px;color:#102a43;line-height:1.4;">
          <div style="font-weight:700;margin-bottom:2px;">${escapeHtml(pt.name)}</div>
          <div style="color:#475569;">${escapeHtml(pt.category || pt.type)}</div>
          ${pt.rating != null ? `<div style="color:#b45309;font-weight:600;">★ ${pt.rating.toFixed(1)}</div>` : ""}
          ${pt.address ? `<div style="color:#64748b;margin-top:2px;">${escapeHtml(pt.address)}</div>` : ""}
          <div style="font-size:10px;font-weight:600;text-transform:uppercase;color:#0f766e;margin-top:4px;">${escapeHtml(sourceLabel)}</div>
        </div>
      `;

      let popup: any = null;
      try {
        popup = olaMaps.addPopup({ offset: [0, -18], closeButton: true }).setHTML(popupHtml);
      } catch {
        popup = null;
      }

      try {
        const markerBuilder = olaMaps.addMarker({ element: el, anchor: "center" }).setLngLat([pt.longitude, pt.latitude]);
        if (popup && typeof markerBuilder.setPopup === "function") {
          markerBuilder.setPopup(popup);
        }
        const marker = markerBuilder.addTo(map);
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          onSelectRef.current(pt);
        });
        markerInstancesRef.current.set(pt.id, marker);
      } catch {
        // Ignore if running in minimal mock environment without full MapLibre Marker DOM support
      }
    });

    return () => {
      markerInstancesRef.current.forEach((m) => {
        try {
          m.remove();
        } catch {
          // ignore
        }
      });
      markerInstancesRef.current.clear();
    };
  }, [olaMaps, map, mapReady, destinationPin, filteredPlaceMarkers]);

  // Center and open popup when user picks a marker from the side panel or Autocomplete
  useEffect(() => {
    if (!map || !mapReady || !selectedMarker) return;
    try {
      const marker = markerInstancesRef.current.get(selectedMarker.id);
      if (marker) {
        const popup = typeof marker.getPopup === "function" ? marker.getPopup() : null;
        if (popup && typeof popup.isOpen === "function" && !popup.isOpen()) {
          marker.togglePopup?.();
        }
      }
      if (typeof map.panTo === "function") {
        map.panTo([selectedMarker.longitude, selectedMarker.latitude], { duration: 350 });
      }
    } catch {
      // ignore
    }
  }, [map, mapReady, selectedMarker]);

  return null;
}
