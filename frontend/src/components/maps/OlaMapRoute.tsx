import { useEffect } from "react";

const ROAD_SOURCE_ID = "voyageai-ola-road-route";
const ROAD_LAYER_ID = "voyageai-ola-road-layer";
const WAYPOINT_SOURCE_ID = "voyageai-ola-waypoint-route";
const WAYPOINT_LAYER_ID = "voyageai-ola-waypoint-layer";

function syncGeoJsonLine(
  map: any,
  sourceId: string,
  layerId: string,
  latLngCoords: [number, number][],
  paint: Record<string, unknown>
) {
  if (!map || typeof map.getSource !== "function") return;

  const coordinates = latLngCoords
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng))
    .map(([lat, lng]) => [lng, lat]);

  const featureCollection = {
    type: "FeatureCollection",
    features:
      coordinates.length >= 2
        ? [
            {
              type: "Feature",
              properties: {},
              geometry: { type: "LineString", coordinates },
            },
          ]
        : [],
  };

  try {
    const existingSource = map.getSource(sourceId);
    if (existingSource && typeof existingSource.setData === "function") {
      existingSource.setData(featureCollection);
      return;
    }

    if (coordinates.length < 2) return;
    if (typeof map.addSource === "function" && typeof map.addLayer === "function") {
      map.addSource(sourceId, { type: "geojson", data: featureCollection });
      map.addLayer({
        id: layerId,
        type: "line",
        source: sourceId,
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint,
      });
    }
  } catch {
    // Wait gracefully if style hasn't finished initializing
  }
}

export function OlaMapRoute({
  map,
  mapReady,
  activeRouteGeometry,
  showWaypointLine,
  waypointPositions,
}: {
  map: any;
  mapReady: boolean;
  activeRouteGeometry: [number, number][] | null;
  showWaypointLine: boolean;
  waypointPositions: [number, number][];
}) {
  useEffect(() => {
    if (!map || !mapReady) return;

    const applyLines = () => {
      syncGeoJsonLine(map, ROAD_SOURCE_ID, ROAD_LAYER_ID, activeRouteGeometry || [], {
        "line-color": "#0f766e",
        "line-width": 5,
        "line-opacity": 0.9,
      });

      syncGeoJsonLine(
        map,
        WAYPOINT_SOURCE_ID,
        WAYPOINT_LAYER_ID,
        showWaypointLine ? waypointPositions : [],
        {
          "line-color": "#0284c7",
          "line-width": 3,
          "line-dasharray": [2, 2],
          "line-opacity": 0.75,
        }
      );
    };

    if (typeof map.isStyleLoaded !== "function" || map.isStyleLoaded()) {
      applyLines();
    } else if (typeof map.once === "function") {
      map.once("style.load", applyLines);
    }
  }, [map, mapReady, activeRouteGeometry, showWaypointLine, waypointPositions]);

  const activePoints =
    activeRouteGeometry && activeRouteGeometry.length > 1
      ? activeRouteGeometry
      : showWaypointLine && waypointPositions.length > 1
        ? waypointPositions
        : [];

  return (
    <div
      data-testid="ola-polyline"
      data-points={JSON.stringify(activePoints)}
      className="hidden"
      aria-hidden="true"
    />
  );
}
