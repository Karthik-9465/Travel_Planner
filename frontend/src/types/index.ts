export interface User {
  id: number;
  email: string;
  username: string;
  first_name?: string;
  last_name?: string;
  full_name: string;
  preferred_currency: string;
  is_email_verified: boolean;
  is_staff: boolean;
  onboarding_completed: boolean;
  created_at: string;
}

export interface DestinationCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon_name: string;
}

export interface Attraction {
  id: number;
  destination: number;
  destination_name: string;
  name: string;
  category: string;
  description: string;
  latitude: string;
  longitude: string;
  estimated_cost: string;
  currency: string;
  suggested_duration_minutes: number;
  opening_hours_note: string;
  is_verified: boolean;
  rating: number;
  image_url: string;
  source: string;
}

export interface Hotel {
  id: number;
  destination: number;
  destination_name: string;
  name: string;
  category: string;
  description: string;
  address: string;
  latitude: string;
  longitude: string;
  price_per_night: string;
  currency: string;
  rating: number;
  amenities: string[];
  image_url: string;
  source: string;
}

export interface Restaurant {
  id: number;
  destination: number;
  destination_name: string;
  name: string;
  cuisine_type: string;
  price_level: string;
  description: string;
  address: string;
  latitude: string;
  longitude: string;
  average_cost: string;
  currency: string;
  rating: number;
  image_url: string;
  source: string;
}

export interface Destination {
  id: number;
  name: string;
  slug: string;
  country: string;
  region: string;
  short_tagline: string;
  description: string;
  image_url: string;
  gallery_urls?: string[];
  categories: DestinationCategory[];
  interests_tags: string[];
  best_time_to_visit: string;
  is_verified_info: boolean;
  data_source: string;
  estimated_daily_budget: string;
  currency: string;
  latitude: string;
  longitude: string;
  popularity_score: number;
  average_rating: number;
  rating_count: number;
  is_featured: boolean;
  travel_tips?: string[];
  ideal_for?: string[];
  attractions?: Attraction[];
  hotels?: Hotel[];
  restaurants?: Restaurant[];
}

export interface RecommendationItem {
  destination: Destination;
  hybrid_score: number;
  relevance_percent: number;
  content_score: number;
  collaborative_score: number;
  collaborative_active: boolean;
  matching_interests: string[];
  explanation: string;
}

export interface RecommendationsResponse {
  algorithm_version: string;
  collaborative_active: boolean;
  mode_reason: string;
  weights: { content: number; collaborative: number };
  results: RecommendationItem[];
}

export interface TravelPreference {
  preferred_destinations: string[];
  travel_interests: string[];
  adventure_score: number;
  nature_score: number;
  historical_score: number;
  beach_score: number;
  cultural_score: number;
  food_score: number;
  shopping_score: number;
  budget_min: string | number;
  budget_max: string | number;
  currency: string;
  preferred_accommodation: string;
  preferred_transport: string;
  travel_group_type: string;
  trip_pace: string;
  preferred_duration_days: number;
}

export interface TripTraveler {
  id?: number;
  name: string;
  age_group: "adult" | "child" | "senior";
  email?: string;
  notes?: string;
}

export interface Trip {
  id: number;
  title: string;
  starting_location: string;
  destination: number;
  destination_detail: Destination;
  departure_date: string;
  return_date: string;
  duration_days: number;
  travelers_count: number;
  travel_type: string;
  total_budget: string;
  currency: string;
  interests: string[];
  preferred_transport: string;
  accommodation_preference: string;
  status: string;
  share_token: string;
  is_shared: boolean;
  notes: string;
  travelers?: TripTraveler[];
  has_itinerary: boolean;
  created_at: string;
}

export interface ItineraryActivity {
  id: number;
  day: number;
  time_slot: "morning" | "afternoon" | "evening";
  start_time: string;
  end_time: string;
  duration_minutes: number;
  title: string;
  description: string;
  category: string;
  location_name: string;
  latitude: string | null;
  longitude: string | null;
  estimated_cost: string;
  currency: string;
  travel_considerations: string;
  order_index: number;
  is_estimate: boolean;
}

export interface ItineraryDay {
  id: number;
  day_number: number;
  date: string;
  title: string;
  notes: string;
  activities: ItineraryActivity[];
}

export interface Itinerary {
  id: number;
  trip: number;
  trip_title: string;
  title: string;
  summary: string;
  generation_mode: string;
  days: ItineraryDay[];
}

export interface Expense {
  id: number;
  trip: number;
  category: string;
  title: string;
  amount: string;
  currency: string;
  expense_date: string;
  notes: string;
  is_estimated: boolean;
}

export interface BudgetSummary {
  trip_id: number;
  currency: string;
  total_estimated_budget: number;
  itinerary_estimated_cost: number;
  logged_estimated_expenses: number;
  total_spent: number;
  remaining_amount: number;
  cost_per_person: number;
  travelers_count: number;
  utilization_percent: number;
  conversion_applied: boolean;
  conversion_note: string | null;
  category_breakdown: { category: string; label: string; amount: number; currency: string }[];
  alerts: { level: "warning" | "danger"; message: string }[];
}

export interface WeatherResponse {
  available: boolean;
  source: string;
  is_live_forecast: boolean;
  destination: string;
  best_time_to_visit_note?: string | null;
  trip_date_coverage_note?: string | null;
  message?: string;
  current: {
    temp_c: number;
    feels_like_c: number;
    humidity: number;
    wind_speed_ms: number;
    rain_1h_mm?: number | null;
    condition: string;
    description: string;
    icon: string;
  } | null;
  forecast: {
    date: string;
    temp_c: number;
    humidity: number;
    wind_speed_ms: number;
    precipitation_prob?: number | null;
    condition: string;
    description: string;
    icon: string;
  }[];
}

export interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  metadata_json: Record<string, unknown>;
  status: string;
  created_at: string;
}

export interface ChatConversation {
  id: number;
  trip: number | null;
  trip_title?: string | null;
  title: string;
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

export interface DestinationReview {
  id: number;
  destination: number;
  destination_name: string;
  author_name: string;
  title: string;
  comment: string;
  rating_score: number | null;
  is_approved: boolean;
  is_flagged: boolean;
  is_owner: boolean;
  created_at: string;
}

export interface OlaMapsUsageSummary {
  month: string;
  api_enabled: boolean;
  enforce_limit: boolean;
  monthly_soft_limit: number;
  published_free_allowance_note?: string;
  counters: Record<string, number>;
  remaining: Record<string, number>;
  warning_buckets: string[];
}

export interface MapConfig {
  provider: string;
  style_url?: string;
  attribution: string;
  api_enabled?: boolean;
  configured?: boolean;
  places_configured: boolean;
  geocoding_configured: boolean;
  routes_configured: boolean;
  usage?: OlaMapsUsageSummary;
  setup_note?: string | null;
}

export interface NearbyPlaceItem {
  id: string;
  place_id?: string;
  type: "attraction" | "hotel" | "restaurant" | "cafe";
  name: string;
  category: string;
  address?: string | null;
  latitude: number;
  longitude: number;
  rating?: number | null;
  user_rating_count?: number | null;
  photo_url?: string | null;
  metadata?: Record<string, string>;
  source: string;
  data_origin: "database" | "external_live";
}

export interface OlaNearbyResponse {
  available: boolean;
  source: string;
  data_origin?: string;
  attribution?: string;
  category: string;
  radius_meters?: number | null;
  cached?: boolean;
  count?: number;
  category_counts?: {
    attraction: number;
    hotel: number;
    restaurant: number;
    cafe: number;
  };
  duplicates_removed?: number;
  results: NearbyPlaceItem[];
  message?: string | null;
}

export interface PlaceAutocompleteItem {
  place_id: string;
  main_text: string;
  secondary_text?: string;
  description: string;
  latitude?: number | null;
  longitude?: number | null;
  types?: string[];
  source: string;
}

export interface PlaceAutocompleteResponse {
  available: boolean;
  source: string;
  attribution?: string;
  cached?: boolean;
  results: PlaceAutocompleteItem[];
  message?: string | null;
}

export interface PlaceDetailsItem {
  place_id: string;
  name: string;
  type?: string;
  category?: string;
  formatted_address?: string;
  latitude?: number | null;
  longitude?: number | null;
  rating?: number | null;
  user_rating_count?: number | null;
  phone?: string | null;
  website?: string | null;
  opening_hours?: string[];
  photo_urls?: string[];
  source: string;
}

export interface PlaceDetailsResponse {
  available: boolean;
  source: string;
  attribution?: string;
  cached?: boolean;
  result: PlaceDetailsItem | null;
  message?: string | null;
}

export type RouteTravelMode =
  | "driving"
  | "two_wheeler"
  | "walking"
  | "cycling"
  | "driving-car"
  | "foot-walking"
  | "cycling-regular";

export interface GeocodeSearchResult {
  place_id: string;
  display_name: string;
  name: string;
  type: string;
  category: string;
  latitude: number;
  longitude: number;
  address: Record<string, string>;
  source: string;
}

export interface RouteStep {
  instruction: string;
  maneuver?: string;
  name?: string;
  distance_meters: number;
  duration_seconds: number;
}

export interface AlternativeRouteSummary {
  index: number;
  description?: string;
  route_labels?: string[];
  distance_meters?: number | null;
  distance_km?: number | null;
  duration_seconds?: number | null;
  duration_minutes?: number | null;
  encoded_polyline?: string | null;
  geometry: [number, number][];
  segments?: {
    distance_km: number;
    duration_minutes: number;
    steps?: RouteStep[];
  }[];
}

export interface RouteCalculationResponse {
  available: boolean;
  source: string;
  profile?: string;
  travel_mode?: string;
  cached?: boolean;
  description?: string;
  route_labels?: string[];
  distance_meters?: number | null;
  distance_km?: number | null;
  duration_seconds?: number | null;
  duration_minutes?: number | null;
  encoded_polyline?: string | null;
  geometry: [number, number][];
  segments?: {
    distance_km: number;
    duration_minutes: number;
    steps?: RouteStep[];
  }[];
  alternative_routes?: AlternativeRouteSummary[];
  message?: string | null;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
