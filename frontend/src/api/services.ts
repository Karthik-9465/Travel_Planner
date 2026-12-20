import { apiClient } from "./client";
import type {
  Attraction,
  BudgetSummary,
  ChatConversation,
  Destination,
  DestinationCategory,
  DestinationReview,
  Expense,
  GeocodeSearchResult,
  Hotel,
  Itinerary,
  MapConfig,
  OlaMapsUsageSummary,
  OlaNearbyResponse,
  PaginatedResponse,
  PlaceAutocompleteResponse,
  PlaceDetailsResponse,
  RecommendationsResponse,
  Restaurant,
  RouteCalculationResponse,
  RouteTravelMode,
  TravelPreference,
  Trip,
  User,
  WeatherResponse,
} from "../types";

export const authApi = {
  register: (payload: Record<string, string>) => apiClient.post("/auth/register/", payload).then((r) => r.data),
  login: (payload: { email: string; password: string }) => apiClient.post("/auth/login/", payload).then((r) => r.data),
  logout: (refresh: string) => apiClient.post("/auth/logout/", { refresh }).then((r) => r.data),
  me: () => apiClient.get<User>("/auth/me/").then((r) => r.data),
  verifyEmail: (token: string) => apiClient.post("/auth/verify-email/", { token }).then((r) => r.data),
  resendVerification: () => apiClient.post("/auth/resend-verification/").then((r) => r.data),
  requestPasswordReset: (email: string) => apiClient.post("/auth/password-reset/", { email }).then((r) => r.data),
  confirmPasswordReset: (payload: { uid: string; token: string; new_password: string }) =>
    apiClient.post("/auth/password-reset/confirm/", payload).then((r) => r.data),
  changePassword: (payload: { current_password: string; new_password: string }) =>
    apiClient.post("/auth/change-password/", payload).then((r) => r.data),
};

export const profileApi = {
  getProfile: () => apiClient.get("/profiles/me/").then((r) => r.data),
  updateProfile: (payload: Record<string, unknown>) => apiClient.patch("/profiles/me/", payload).then((r) => r.data),
  getPreferences: () => apiClient.get<TravelPreference>("/profiles/preferences/").then((r) => r.data),
  updatePreferences: (payload: Partial<TravelPreference>) =>
    apiClient.patch<TravelPreference>("/profiles/preferences/", payload).then((r) => r.data),
  completeOnboarding: (payload: Record<string, unknown>) =>
    apiClient.post("/profiles/onboarding/", payload).then((r) => r.data),
};

const INVALID_SLUG_PLACEHOLDERS = new Set(["na", "n/a", "none", "null", "undefined", "nan"]);

export function formatDisplayAddress(address: string | null | undefined): string {
  if (typeof address !== "string") return "Address unavailable";
  const cleaned = address.trim();
  if (!cleaned || INVALID_SLUG_PLACEHOLDERS.has(cleaned.toLowerCase()) || cleaned === "-") {
    return "Address unavailable";
  }
  return cleaned;
}

export function normalizeExternalWebsite(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== "string") return null;
  const cleaned = rawUrl.trim();
  if (!cleaned || INVALID_SLUG_PLACEHOLDERS.has(cleaned.toLowerCase()) || cleaned === "-") {
    return null;
  }
  if (cleaned.startsWith("/") || cleaned.startsWith("#") || cleaned.startsWith("?")) {
    return null;
  }
  const lower = cleaned.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("mailto:") ||
    lower.startsWith("tel:")
  ) {
    return null;
  }
  let candidate: string;
  if (/^https?:\/\//i.test(cleaned)) {
    candidate = cleaned;
  } else if (cleaned.includes(".") && !/\s/.test(cleaned) && !cleaned.split("/")[0].includes(":")) {
    candidate = `https://${cleaned}`;
  } else {
    return null;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes(".") || host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidDestinationSlug(slug: string | null | undefined): slug is string {
  if (typeof slug !== "string") return false;
  const trimmed = slug.trim();
  if (!trimmed) return false;
  if (INVALID_SLUG_PLACEHOLDERS.has(trimmed.toLowerCase())) return false;
  return /^[a-z0-9][a-z0-9_-]*$/i.test(trimmed);
}

function requireValidDestinationSlug(slug: string | null | undefined): string {
  if (!isValidDestinationSlug(slug)) {
    throw new Error("Invalid destination slug.");
  }
  return slug.trim();
}

export const destinationsApi = {
  categories: () => apiClient.get<DestinationCategory[]>("/destinations/categories/").then((r) => r.data),
  list: (params?: Record<string, string | number | boolean>) =>
    apiClient.get<PaginatedResponse<Destination>>("/destinations/catalog/", { params }).then((r) => r.data),
  detail: (slug: string) => {
    if (!isValidDestinationSlug(slug)) {
      return Promise.reject(new Error("Invalid destination slug."));
    }
    return apiClient.get<Destination>(`/destinations/catalog/${slug.trim()}/`).then((r) => r.data);
  },
  create: (payload: Record<string, unknown>) => apiClient.post("/destinations/catalog/", payload).then((r) => r.data),
  update: (slug: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/destinations/catalog/${requireValidDestinationSlug(slug)}/`, payload).then((r) => r.data),
  remove: (slug: string) => apiClient.delete(`/destinations/catalog/${requireValidDestinationSlug(slug)}/`).then((r) => r.data),
  hotels: (params?: Record<string, string | number>) =>
    apiClient.get<PaginatedResponse<Hotel>>("/destinations/hotels/", { params }).then((r) => r.data),
  restaurants: (params?: Record<string, string | number>) =>
    apiClient.get<PaginatedResponse<Restaurant>>("/destinations/restaurants/", { params }).then((r) => r.data),
  attractions: (params?: Record<string, string | number>) =>
    apiClient.get<PaginatedResponse<Attraction>>("/destinations/attractions/", { params }).then((r) => r.data),
};

export const recommendationsApi = {
  personalized: (limit = 8) =>
    apiClient.get<RecommendationsResponse>("/recommendations/me/", { params: { limit } }).then((r) => r.data),
  publicPreview: (interests?: string, maxBudget?: number) =>
    apiClient
      .get("/recommendations/preview/", { params: { interests, max_budget: maxBudget } })
      .then((r) => r.data),
};

export const tripsApi = {
  list: (params?: Record<string, string | number>) =>
    apiClient.get<PaginatedResponse<Trip>>("/trips/", { params }).then((r) => r.data),
  detail: (id: number | string) => apiClient.get<Trip>(`/trips/${id}/`).then((r) => r.data),
  create: (payload: Record<string, unknown>) => apiClient.post<Trip>("/trips/", payload).then((r) => r.data),
  update: (id: number | string, payload: Record<string, unknown>) =>
    apiClient.patch<Trip>(`/trips/${id}/`, payload).then((r) => r.data),
  remove: (id: number | string) => apiClient.delete(`/trips/${id}/`).then((r) => r.data),
  duplicate: (id: number | string) => apiClient.post<Trip>(`/trips/${id}/duplicate/`, {}).then((r) => r.data),
  toggleShare: (id: number | string, isShared?: boolean) =>
    apiClient.post(`/trips/${id}/toggle-share/`, { is_shared: isShared }).then((r) => r.data),
  sharedDetail: (token: string) => apiClient.get(`/trips/shared/${token}/`).then((r) => r.data),
};

export const itineraryApi = {
  getForTrip: (tripId: number | string) => apiClient.get<Itinerary | { itinerary: null }>(`/itineraries/trip/${tripId}/`).then((r) => r.data),
  generateForTrip: (tripId: number | string) => apiClient.post<Itinerary>(`/itineraries/trip/${tripId}/`, {}).then((r) => r.data),
  regenerateDay: (tripId: number | string, dayNumber: number) =>
    apiClient.post(`/itineraries/trip/${tripId}/days/${dayNumber}/regenerate/`, {}).then((r) => r.data),
  addActivity: (payload: Record<string, unknown>) => apiClient.post("/itineraries/activities/", payload).then((r) => r.data),
  updateActivity: (id: number, payload: Record<string, unknown>) =>
    apiClient.patch(`/itineraries/activities/${id}/`, payload).then((r) => r.data),
  deleteActivity: (id: number) => apiClient.delete(`/itineraries/activities/${id}/`).then((r) => r.data),
  reorderDay: (dayId: number, activityIds: number[]) =>
    apiClient.post("/itineraries/activities/reorder/", { day_id: dayId, activity_ids: activityIds }).then((r) => r.data),
};

export const budgetApi = {
  summary: (tripId: number | string) => apiClient.get<BudgetSummary>(`/budgets/summary/${tripId}/`).then((r) => r.data),
  expenses: (tripId: number | string) =>
    apiClient.get<PaginatedResponse<Expense>>("/budgets/expenses/", { params: { trip: tripId, page_size: 100 } }).then((r) => r.data),
  addExpense: (payload: Record<string, unknown>) => apiClient.post<Expense>("/budgets/expenses/", payload).then((r) => r.data),
  updateExpense: (id: number, payload: Record<string, unknown>) =>
    apiClient.patch<Expense>(`/budgets/expenses/${id}/`, payload).then((r) => r.data),
  deleteExpense: (id: number) => apiClient.delete(`/budgets/expenses/${id}/`).then((r) => r.data),
};

export const weatherApi = {
  forDestination: (slug: string, startDate?: string, endDate?: string) => {
    if (!isValidDestinationSlug(slug)) {
      return Promise.reject(new Error("Invalid destination slug."));
    }
    return apiClient
      .get<WeatherResponse>(`/weather/destination/${slug.trim()}/`, {
        params: { start_date: startDate, end_date: endDate },
      })
      .then((r) => r.data);
  },
};

export const mapsApi = {
  config: () => apiClient.get<MapConfig>("/maps/config/").then((r) => r.data),
  usage: () => apiClient.get<OlaMapsUsageSummary>("/maps/usage/").then((r) => r.data),
  trackMapLoad: (destinationSlug?: string) =>
    apiClient
      .post<{ allowed: boolean; source: string; message: string | null; usage: OlaMapsUsageSummary }>(
        "/maps/usage/map-load/",
        { destination_slug: isValidDestinationSlug(destinationSlug) ? destinationSlug.trim() : "" }
      )
      .then((r) => r.data),
  destinationMarkers: (slug: string) => {
    if (!isValidDestinationSlug(slug)) {
      return Promise.reject(new Error("Invalid destination slug."));
    }
    return apiClient.get(`/maps/destination/${slug.trim()}/markers/`).then((r) => r.data);
  },
  nearbyPlaces: (slug: string, category = "all", radius = 5000, signal?: AbortSignal) => {
    if (!isValidDestinationSlug(slug)) {
      return Promise.reject(new Error("Invalid destination slug."));
    }
    return apiClient
      .get<OlaNearbyResponse>(`/maps/destination/${slug.trim()}/nearby/`, { params: { category, radius }, signal })
      .then((r) => r.data);
  },
  nearbyPlacesByCoords: (
    latitude: number,
    longitude: number,
    category = "all",
    radius = 5000,
    maxResults = 20,
    signal?: AbortSignal
  ) => {
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return Promise.reject(new Error("Valid latitude and longitude coordinates are required."));
    }
    return apiClient
      .get<OlaNearbyResponse>("/maps/nearby/", {
        params: { latitude, longitude, category, radius, max_results: maxResults },
        signal,
      })
      .then((r) => r.data);
  },
  autocomplete: (
    q: string,
    opts?: { lat?: number; lon?: number; radius?: number },
    signal?: AbortSignal
  ) =>
    apiClient
      .get<PlaceAutocompleteResponse>("/maps/places/autocomplete/", {
        params: { q, lat: opts?.lat, lon: opts?.lon, radius: opts?.radius },
        signal,
      })
      .then((r) => r.data),
  placeDetails: (placeId: string, signal?: AbortSignal) =>
    apiClient
      .get<PlaceDetailsResponse>(`/maps/places/${encodeURIComponent(placeId)}/`, { signal })
      .then((r) => r.data),
  placePhotoUrl: (photoRef: string, maxWidthPx = 600) => {
    const base = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api/v1").replace(/\/$/, "");
    return `${base}/maps/places/photo/?photo_reference=${encodeURIComponent(photoRef)}&maxWidthPx=${maxWidthPx}`;
  },
  geocodeSearch: (q: string, limit = 5, signal?: AbortSignal) =>
    apiClient
      .get<{ available: boolean; source?: string; results: GeocodeSearchResult[]; message?: string }>(
        "/maps/geocode/search/",
        { params: { q, limit }, signal }
      )
      .then((r) => r.data),
  geocodeReverse: (lat: number, lon: number, signal?: AbortSignal) =>
    apiClient
      .get<{
        available: boolean;
        source?: string;
        result: { place_id?: string; display_name: string; latitude: number; longitude: number } | null;
        message?: string;
      }>("/maps/geocode/reverse/", { params: { lat, lon }, signal })
      .then((r) => r.data),
  calculateDirections: (
    coordinates: { latitude: number; longitude: number }[],
    profile: RouteTravelMode = "driving",
    alternatives = false
  ) =>
    apiClient
      .post<RouteCalculationResponse>("/maps/directions/", { coordinates, profile, alternatives })
      .then((r) => r.data),
  tripRoute: (tripId: number | string, includeDirections = false, profile: RouteTravelMode = "driving") =>
    apiClient
      .get(`/maps/trip/${tripId}/route/`, {
        params: { include_directions: includeDirections ? "true" : "false", profile },
      })
      .then((r) => r.data),
};

export const chatbotApi = {
  status: () => apiClient.get<{ configured: boolean; message: string }>("/chatbot/status/").then((r) => r.data),
  conversations: () =>
    apiClient.get<PaginatedResponse<ChatConversation>>("/chatbot/conversations/", { params: { page_size: 50 } }).then((r) => r.data),
  createConversation: (payload: { trip?: number | null; title?: string }) =>
    apiClient.post<ChatConversation>("/chatbot/conversations/", payload).then((r) => r.data),
  deleteConversation: (id: number) => apiClient.delete(`/chatbot/conversations/${id}/`).then((r) => r.data),
  sendMessage: (convId: number, content: string) =>
    apiClient.post(`/chatbot/conversations/${convId}/messages/`, { content }).then((r) => r.data),
  retryLast: (convId: number) => apiClient.post(`/chatbot/conversations/${convId}/retry/`, {}).then((r) => r.data),
};

export const wishlistApi = {
  list: (itemType?: string) =>
    apiClient.get("/wishlist/items/", { params: { item_type: itemType, page_size: 100 } }).then((r) => r.data),
  add: (payload: { item_type: "destination" | "attraction" | "hotel"; destination?: number; attraction?: number; hotel?: number; notes?: string }) =>
    apiClient.post("/wishlist/items/", payload).then((r) => r.data),
  remove: (id: number) => apiClient.delete(`/wishlist/items/${id}/`).then((r) => r.data),
  savedTrips: () => apiClient.get("/wishlist/saved-trips/", { params: { page_size: 100 } }).then((r) => r.data),
  saveTrip: (payload: { trip: number; folder_name?: string; notes?: string }) =>
    apiClient.post("/wishlist/saved-trips/", payload).then((r) => r.data),
  removeSavedTrip: (id: number) => apiClient.delete(`/wishlist/saved-trips/${id}/`).then((r) => r.data),
};

export const reviewsApi = {
  list: (destinationId: number) =>
    apiClient.get<PaginatedResponse<DestinationReview>>("/reviews/items/", { params: { destination: destinationId, page_size: 50 } }).then((r) => r.data),
  create: (payload: { destination: number; title: string; comment: string; score: number }) =>
    apiClient.post<DestinationReview>("/reviews/items/", payload).then((r) => r.data),
  update: (id: number, payload: { title?: string; comment?: string; score?: number }) =>
    apiClient.patch<DestinationReview>(`/reviews/items/${id}/`, payload).then((r) => r.data),
  remove: (id: number) => apiClient.delete(`/reviews/items/${id}/`).then((r) => r.data),
};

export const analyticsApi = {
  userDashboard: () => apiClient.get("/analytics/dashboard/").then((r) => r.data),
  adminOverview: () => apiClient.get("/analytics/admin/overview/").then((r) => r.data),
  adminUsers: () => apiClient.get("/analytics/admin/users/").then((r) => r.data),
  adminUpdateUser: (userId: number, payload: { is_active?: boolean; is_staff?: boolean }) =>
    apiClient.patch(`/analytics/admin/users/${userId}/`, payload).then((r) => r.data),
  adminReviews: () => apiClient.get("/analytics/admin/reviews/").then((r) => r.data),
  adminModerateReview: (reviewId: number, payload: { is_approved?: boolean; is_flagged?: boolean }) =>
    apiClient.patch(`/analytics/admin/reviews/${reviewId}/`, payload).then((r) => r.data),
  adminDeleteReview: (reviewId: number) => apiClient.delete(`/analytics/admin/reviews/${reviewId}/`).then((r) => r.data),
};
