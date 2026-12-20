export interface MapMarkerPoint {
  id: string;
  place_id?: string;
  type: "destination" | "attraction" | "hotel" | "restaurant" | "cafe" | "waypoint" | "search";
  name: string;
  category?: string;
  address?: string | null;
  latitude: number;
  longitude: number;
  subtitle?: string;
  dayNumber?: number;
  rating?: number | null;
  user_rating_count?: number | null;
  photo_url?: string | null;
  source?: string;
  data_origin?: "database" | "external_live";
  isCached?: boolean;
  metadata?: Record<string, string>;
}

export const PIN_STYLES: Record<MapMarkerPoint["type"], { bg: string; label: string }> = {
  destination: { bg: "#0d9488", label: "★" },
  attraction: { bg: "#0f766e", label: "A" },
  hotel: { bg: "#102a43", label: "H" },
  restaurant: { bg: "#d97706", label: "R" },
  cafe: { bg: "#b45309", label: "C" },
  waypoint: { bg: "#0284c7", label: "W" },
  search: { bg: "#7c3aed", label: "S" },
};

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
