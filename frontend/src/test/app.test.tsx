import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("olamaps-web-sdk", () => {
  class MockMarker {
    setLngLat() { return this; }
    setPopup() { return this; }
    addTo() { return this; }
    getPopup() { return null; }
    remove() {}
  }
  class MockPopup {
    setHTML() { return this; }
    isOpen() { return false; }
  }
  class MockLngLatBounds {
    extend() { return this; }
  }
  class MockOlaMaps {
    static LngLatBounds = MockLngLatBounds;
    init() {
      return Promise.resolve({
        on(evt: string, cb: () => void) {
          if (evt === "load") cb();
        },
        once(evt: string, cb: () => void) {
          if (evt === "style.load") cb();
        },
        addControl() {},
        fitBounds() {},
        setCenter() {},
        setZoom() {},
        panTo() {},
        isStyleLoaded() { return true; },
        getSource() { return null; },
        addSource() {},
        addLayer() {},
        remove() {},
      });
    }
    addNavigationControls() { return {}; }
    addMarker() { return new MockMarker(); }
    addPopup() { return new MockPopup(); }
  }
  return { OlaMaps: MockOlaMaps };
});
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { loginSchema, registerSchema, tripSchema, expenseSchema, reviewSchema } from "../validations/schemas";
import { ToastProvider } from "../context/ToastContext";
import { ThemeProvider } from "../context/ThemeContext";
import { AuthProvider } from "../context/AuthContext";
import { LoginPage } from "../pages/AuthPages";
import { LandingPage } from "../pages/LandingPage";
import { ProtectedRoute, AdminRoute } from "../components/layout/Layouts";
import { DestinationCard } from "../components/destinations/DestinationCard";
import { WeatherPanel } from "../components/weather/WeatherPanel";
import { InteractiveMapView } from "../components/maps/InteractiveMapView";
import { DestinationDetailPage } from "../pages/DestinationDetailPage";
import * as services from "../api/services";

describe("Zod validation schemas", () => {
  it("rejects mismatched registration passwords", () => {
    const res = registerSchema.safeParse({
      full_name: "Test User",
      username: "testuser",
      email: "test@example.com",
      password: "Password123!",
      confirm_password: "DifferentPassword!",
    });
    expect(res.success).toBe(false);
  });

  it("rejects return date earlier than departure date", () => {
    const res = tripSchema.safeParse({
      title: "Kyoto Trip",
      starting_location: "NYC",
      destination: 1,
      departure_date: "2027-06-10",
      return_date: "2027-06-05",
      travelers_count: 2,
      travel_type: "couple",
      total_budget: 1500,
      currency: "USD",
      preferred_transport: "flight",
      accommodation_preference: "midrange",
    });
    expect(res.success).toBe(false);
  });

  it("rejects zero or negative expense amount", () => {
    const res = expenseSchema.safeParse({
      category: "food",
      title: "Dinner",
      amount: 0,
      currency: "USD",
      expense_date: "2027-06-10",
    });
    expect(res.success).toBe(false);
  });

  it("accepts valid login payload", () => {
    const res = loginSchema.safeParse({ email: "user@example.com", password: "secret" });
    expect(res.success).toBe(true);
  });
});

describe("UI Components & Navigation", () => {
  it("renders DestinationCard with honest curated seed badge and budget", () => {
    render(
      <MemoryRouter>
        <DestinationCard
          destination={{
            id: 1,
            name: "Kyoto",
            slug: "kyoto",
            country: "Japan",
            region: "Kansai",
            short_tagline: "Ancient shrines and bamboo groves",
            description: "Cultural capital",
            image_url: "https://example.com/kyoto.jpg",
            categories: [{ id: 1, name: "Cultural", slug: "cultural", description: "", icon_name: "landmark" }],
            interests_tags: ["culture"],
            best_time_to_visit: "Spring",
            is_verified_info: false,
            data_source: "curated_seed",
            estimated_daily_budget: "165.00",
            currency: "USD",
            latitude: "35.0116",
            longitude: "135.7681",
            popularity_score: 96,
            average_rating: 4.8,
            rating_count: 10,
            is_featured: true,
          }}
        />
      </MemoryRouter>
    );
    expect(screen.getByText("Kyoto")).toBeInTheDocument();
    expect(screen.getByText("Curated Seed")).toBeInTheDocument();
    expect(screen.getByText(/\$165 \/ day/)).toBeInTheDocument();
  });

  it("redirects unauthenticated user from ProtectedRoute to /login", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={["/dashboard"]}>
                <Routes>
                  <Route path="/login" element={<div>Login Screen</div>} />
                  <Route element={<ProtectedRoute />}>
                    <Route path="/dashboard" element={<div>Private Dashboard</div>} />
                  </Route>
                </Routes>
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Login Screen")).toBeInTheDocument();
    });
  });

  it("shows validation error on empty LoginPage submission", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter>
                <LoginPage />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Sign In/i }));
    await waitFor(() => {
      expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument();
    });
  });

  it("renders reviewSchema validation cleanly", () => {
    expect(reviewSchema.safeParse({ title: "A", comment: "short", score: 5 }).success).toBe(false);
    expect(reviewSchema.safeParse({ title: "Amazing", comment: "Loved every part of this trip!", score: 5 }).success).toBe(true);
  });

  it("renders WeatherPanel live forecast with humidity and precipitation", async () => {
    vi.spyOn(services.weatherApi, "forDestination").mockResolvedValueOnce({
      available: true,
      source: "openweathermap",
      is_live_forecast: true,
      destination: "Munnar",
      current: {
        temp_c: 18,
        feels_like_c: 18,
        humidity: 88,
        wind_speed_ms: 1.5,
        rain_1h_mm: 0.4,
        condition: "Rain",
        description: "light rain",
        icon: "10d",
      },
      forecast: [
        {
          date: "2026-12-15",
          temp_c: 21,
          humidity: 72,
          wind_speed_ms: 2.0,
          precipitation_prob: 60,
          condition: "Rain",
          description: "moderate rain",
          icon: "10d",
        },
      ],
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <WeatherPanel destinationSlug="munnar" />
      </QueryClientProvider>
    );
    await waitFor(() => {
      expect(screen.getByText(/Weather & Forecast — Munnar/i)).toBeInTheDocument();
      expect(screen.getByText("0.4 mm/h")).toBeInTheDocument();
      expect(screen.getByText(/60% precip/i)).toBeInTheDocument();
    });
  });

  it("renders LandingPage hero and demonstration testimonials label", async () => {
    vi.spyOn(services.destinationsApi, "list").mockResolvedValueOnce({ count: 0, next: null, previous: null, results: [] });
    vi.spyOn(services.recommendationsApi, "publicPreview").mockResolvedValueOnce({ mode: "public_content_popularity_preview", results: [] });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter>
                <LandingPage />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );
    expect(screen.getByText(/Plan Smarter Journeys/i)).toBeInTheDocument();
    expect(screen.getByText(/Demonstration Content/i)).toBeInTheDocument();
  });

  it("blocks AdminRoute for unauthenticated user", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={["/admin"]}>
                <Routes>
                  <Route path="/login" element={<div>Login Required</div>} />
                  <Route element={<AdminRoute />}>
                    <Route path="/admin" element={<div>Admin Panel</div>} />
                  </Route>
                </Routes>
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );
    await waitFor(() => {
      expect(screen.getByText("Login Required")).toBeInTheDocument();
    });
  });

  it("renders InteractiveMapView honest missing-key notice when VITE_OLA_MAPS_API_KEY is unset", async () => {
    vi.stubEnv("VITE_OLA_MAPS_API_KEY", "");
    vi.spyOn(services.mapsApi, "config").mockResolvedValueOnce({
      provider: "ola_maps",
      attribution: "Powered by Ola Maps",
      api_enabled: true,
      configured: false,
      places_configured: false,
      geocoding_configured: false,
      routes_configured: false,
      setup_note: "OLA_MAPS_API_KEY is not configured.",
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <InteractiveMapView
          center={{ name: "Munnar", latitude: 10.0889, longitude: 77.0595 }}
          destinationSlug="munnar"
          markers={[
            {
              id: "attr-1",
              type: "attraction",
              name: "Eravikulam National Park",
              category: "Nature",
              latitude: 10.1977,
              longitude: 77.0558,
              data_origin: "database",
            },
          ]}
        />
      </QueryClientProvider>
    );
    expect(screen.getByText("Eravikulam National Park")).toBeInTheDocument();
    expect(screen.getByText(/Ola Maps Browser API Key Required/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Load Ola Places/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Search places or address \(Ola Maps\)/i)).toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it("renders InteractiveMapView loading, live Ola Places, cached fallback, empty, and unavailable Retry states", async () => {
    vi.stubEnv("VITE_OLA_MAPS_API_KEY", "test-ola-browser-key");
    vi.spyOn(services.mapsApi, "trackMapLoad").mockResolvedValue({
      allowed: true,
      source: "ola_maps",
      message: null,
      usage: {
        month: "2026-12",
        api_enabled: true,
        enforce_limit: true,
        monthly_soft_limit: 50000,
        counters: { dynamic_map_loads: 1 },
        remaining: { dynamic_map_loads: 49999 },
        warning_buckets: [],
      },
    });
    vi.spyOn(services.mapsApi, "config").mockResolvedValue({
      provider: "ola_maps",
      attribution: "Powered by Ola Maps",
      api_enabled: true,
      configured: true,
      places_configured: true,
      geocoding_configured: true,
      routes_configured: true,
      setup_note: null,
    });

    let resolvePending!: (v: any) => void;
    const nearbySpy = vi
      .spyOn(services.mapsApi, "nearbyPlaces")
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePending = resolve;
          })
      )
      .mockResolvedValueOnce({
        available: true,
        source: "ola_places",
        data_origin: "external_live",
        category: "all",
        cached: true,
        count: 1,
        results: [
          {
            id: "ola-tea_valley",
            place_id: "ola-platform:tea_valley",
            type: "hotel",
            name: "Tea Valley Resort",
            category: "Hotel",
            latitude: 10.09,
            longitude: 77.06,
            rating: 4.5,
            source: "ola_places",
            data_origin: "external_live",
          },
        ],
        message: null,
      })
      .mockResolvedValueOnce({
        available: true,
        source: "ola_places",
        data_origin: "external_live",
        category: "all",
        cached: false,
        count: 0,
        results: [],
        message: null,
      })
      .mockResolvedValueOnce({
        available: false,
        source: "ola_places_rate_limited",
        data_origin: "external_live",
        category: "all",
        cached: false,
        count: 0,
        results: [],
        message: "Ola Maps Places API quota or rate limit exceeded (HTTP 429).",
      });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <InteractiveMapView
          center={{ name: "Munnar", latitude: 10.0889, longitude: 77.0595 }}
          destinationSlug="munnar"
          markers={[
            {
              id: "attr-1",
              type: "attraction",
              name: "Eravikulam National Park",
              category: "Nature",
              latitude: 10.1977,
              longitude: 77.0558,
              data_origin: "database",
            },
          ]}
        />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("ola-map-container")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Load Ola Places/i }));
    await waitFor(() => {
      expect(screen.getByText(/Loading nearby places from Ola Maps Places API/i)).toBeInTheDocument();
    });

    resolvePending({
      available: true,
      source: "ola_places",
      data_origin: "external_live",
      category: "all",
      cached: false,
      count: 1,
      results: [
        {
          id: "ola-saravana",
          place_id: "ola-platform:saravana",
          type: "restaurant",
          name: "Saravana Bhavan Munnar",
          category: "Restaurant",
          latitude: 10.088,
          longitude: 77.06,
          rating: 4.4,
          source: "ola_places",
          data_origin: "external_live",
        },
      ],
      message: null,
    });

    await waitFor(() => {
      expect(screen.getByText(/Loaded 1 live Ola Places/i)).toBeInTheDocument();
      expect(screen.getByText(/Live Ola Places \(1\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Database Catalog \(1\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Mapped Places \(2\)/i)).toBeInTheDocument();
      expect(screen.getByText("Saravana Bhavan Munnar")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Restaurants \(1\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/Mapped Places \(1\)/i)).toBeInTheDocument();
      expect(screen.getByText("Saravana Bhavan Munnar")).toBeInTheDocument();
      expect(screen.queryByText("Eravikulam National Park")).not.toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /^All \(2\)$/i }));

    fireEvent.click(screen.getByRole("button", { name: /Refresh Ola Places/i }));
    await waitFor(() => {
      expect(screen.getByText(/Cached Ola Places \(1\)/i)).toBeInTheDocument();
      expect(screen.getByText("Tea Valley Resort")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Refresh Ola Places/i }));
    await waitFor(() => {
      expect(screen.getByText(/No nearby Ola Maps places matched within 5 km/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Refresh Ola Places/i }));
    await waitFor(() => {
      expect(screen.getByText(/Ola Maps Places API quota or rate limit exceeded/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument();
    });
    expect(nearbySpy).toHaveBeenCalledTimes(4);
    nearbySpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it("retains cached Ola Places on refresh failure and avoids duplicate requests on dropdown category change", async () => {
    vi.stubEnv("VITE_OLA_MAPS_API_KEY", "test-ola-browser-key");
    vi.spyOn(services.mapsApi, "trackMapLoad").mockResolvedValue({
      allowed: true,
      source: "ola_maps",
      message: null,
      usage: {
        month: "2026-12",
        api_enabled: true,
        enforce_limit: true,
        monthly_soft_limit: 50000,
        counters: { dynamic_map_loads: 1 },
        remaining: { dynamic_map_loads: 49999 },
        warning_buckets: [],
      },
    });
    vi.spyOn(services.mapsApi, "config").mockResolvedValue({
      provider: "ola_maps",
      attribution: "Powered by Ola Maps",
      api_enabled: true,
      configured: true,
      places_configured: true,
      geocoding_configured: true,
      routes_configured: true,
      setup_note: null,
    });

    const nearbySpy = vi
      .spyOn(services.mapsApi, "nearbyPlaces")
      .mockResolvedValueOnce({
        available: true,
        source: "ola_places",
        data_origin: "external_live",
        category: "all",
        cached: false,
        count: 2,
        results: [
          {
            id: "ola-10",
            place_id: "ola-platform:10",
            type: "hotel",
            name: "Munnar Tea Inn",
            category: "Hotel",
            latitude: 10.09,
            longitude: 77.06,
            source: "ola_places",
            data_origin: "external_live",
          },
          {
            id: "ola-11",
            place_id: "ola-platform:11",
            type: "restaurant",
            name: "Hill Spice",
            category: "Restaurant",
            latitude: 10.091,
            longitude: 77.061,
            source: "ola_places",
            data_origin: "external_live",
          },
        ],
        message: null,
      })
      .mockResolvedValueOnce({
        available: false,
        source: "ola_places_error",
        data_origin: "external_live",
        category: "all",
        cached: false,
        count: 0,
        results: [],
        message: "Ola Places API gateway timed out.",
      });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <InteractiveMapView
          center={{ name: "Munnar", latitude: 10.0889, longitude: 77.0595 }}
          destinationSlug="munnar"
          autoLoadLive
          markers={[
            {
              id: "attr-1",
              type: "attraction",
              name: "Eravikulam National Park",
              category: "Nature",
              latitude: 10.1977,
              longitude: 77.0558,
              data_origin: "database",
            },
          ]}
        />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Mapped Places \(3\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Ola Places \+2/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^All \(3\)$/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^Hotels \(1\)$/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Ola Places category"), { target: { value: "hotel" } });
    await waitFor(() => {
      expect(screen.getByText(/Mapped Places \(1\)/i)).toBeInTheDocument();
      expect(screen.getByText("Munnar Tea Inn")).toBeInTheDocument();
      expect(screen.queryByText("Hill Spice")).not.toBeInTheDocument();
    });
    expect(nearbySpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /^All \(3\)$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Refresh Ola Places/i }));
    await waitFor(() => {
      expect(screen.getByText(/Ola Places API gateway timed out/i)).toBeInTheDocument();
      expect(screen.getByText(/Cached Ola \+2/i)).toBeInTheDocument();
      expect(screen.getByText(/Mapped Places \(3\)/i)).toBeInTheDocument();
      expect(screen.getByText("Munnar Tea Inn")).toBeInTheDocument();
    });
    expect(nearbySpy).toHaveBeenCalledTimes(2);
    nearbySpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it("plans point-to-point Ola Maps directions, handles mode changes and unsupported mode errors", async () => {
    vi.stubEnv("VITE_OLA_MAPS_API_KEY", "test-ola-browser-key");
    vi.spyOn(services.mapsApi, "trackMapLoad").mockResolvedValue({
      allowed: true,
      source: "ola_maps",
      message: null,
      usage: {
        month: "2026-12",
        api_enabled: true,
        enforce_limit: true,
        monthly_soft_limit: 50000,
        counters: { dynamic_map_loads: 1 },
        remaining: { dynamic_map_loads: 49999 },
        warning_buckets: [],
      },
    });
    vi.spyOn(services.mapsApi, "config").mockResolvedValue({
      provider: "ola_maps",
      attribution: "Powered by Ola Maps",
      api_enabled: true,
      configured: true,
      places_configured: true,
      geocoding_configured: true,
      routes_configured: true,
      setup_note: null,
    });

    const dirSpy = vi
      .spyOn(services.mapsApi, "calculateDirections")
      .mockResolvedValueOnce({
        available: true,
        source: "ola_routes",
        profile: "driving",
        travel_mode: "driving",
        distance_meters: 13083,
        distance_km: 13.08,
        duration_seconds: 1223,
        duration_minutes: 20.4,
        geometry: [
          [10.089, 77.06],
          [10.095, 77.09],
          [10.104, 77.132],
        ],
        segments: [
          {
            distance_km: 13.08,
            duration_minutes: 20.4,
            steps: [
              {
                instruction: "Head southwest on Northern Outlet Road, SH17",
                distance_meters: 78,
                duration_seconds: 12,
              },
            ],
          },
        ],
      })
      .mockResolvedValueOnce({
        available: false,
        source: "unsupported_travel_mode",
        profile: "cycling",
        travel_mode: "cycling",
        geometry: [],
        message: "Travel mode cycling is not supported in this corridor.",
      });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <InteractiveMapView
          center={{ name: "Munnar", latitude: 10.0889, longitude: 77.0595 }}
          destinationSlug="munnar"
          markers={[
            {
              id: "attr-1",
              type: "attraction",
              name: "Eravikulam National Park",
              latitude: 10.196,
              longitude: 77.0043,
              data_origin: "database",
            },
            {
              id: "attr-2",
              type: "attraction",
              name: "Munnar Tea Museum",
              latitude: 10.089,
              longitude: 77.06,
              data_origin: "database",
            },
            {
              id: "attr-3",
              type: "attraction",
              name: "Mattupetty Dam",
              latitude: 10.104,
              longitude: 77.132,
              data_origin: "database",
            },
          ]}
        />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect((screen.getByLabelText("Route origin") as HTMLSelectElement).value).toBe("attr-2");
      expect((screen.getByLabelText("Route destination") as HTMLSelectElement).value).toBe("attr-3");
    });

    fireEvent.change(screen.getByLabelText("Route destination"), { target: { value: "attr-2" } });
    fireEvent.click(screen.getByRole("button", { name: /Get Ola Route/i }));
    expect(screen.getByText(/Origin and destination must be different/i)).toBeInTheDocument();
    expect(dirSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Route destination"), { target: { value: "attr-3" } });
    fireEvent.click(screen.getByRole("button", { name: /Get Ola Route/i }));

    await waitFor(() => {
      expect(dirSpy).toHaveBeenCalledWith(
        [
          { latitude: 10.089, longitude: 77.06 },
          { latitude: 10.104, longitude: 77.132 },
        ],
        "driving",
        false
      );
      expect(screen.getByText(/13.08 km/i)).toBeInTheDocument();
      expect(screen.getByText(/20.4 mins/i)).toBeInTheDocument();
      expect(screen.getByText(/Head southwest on Northern Outlet Road, SH17/i)).toBeInTheDocument();
      expect(screen.getByTestId("ola-polyline")).toHaveAttribute(
        "data-points",
        JSON.stringify([
          [10.089, 77.06],
          [10.095, 77.09],
          [10.104, 77.132],
        ])
      );
    });

    // Switch to cycling -> verifies honest unsupported mode banner without fake route
    fireEvent.change(screen.getByLabelText("Travel mode"), { target: { value: "cycling" } });
    await waitFor(() => {
      expect(screen.getByText(/Travel mode cycling is not supported in this corridor/i)).toBeInTheDocument();
    });

    dirSpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it("synchronizes DestinationDetailPage database vs live Ola Places tab counts", async () => {
    vi.spyOn(services.destinationsApi, "detail").mockResolvedValueOnce({
      id: 10,
      name: "Munnar",
      slug: "munnar",
      country: "India",
      region: "Kerala",
      short_description: "Hill station",
      description: "Tea plantations",
      image_url: "https://example.com/munnar.jpg",
      latitude: 10.0889,
      longitude: 77.0595,
      estimated_daily_budget: 75,
      currency: "USD",
      best_time_to_visit: "Sep-May",
      popularity_score: 90,
      average_rating: 4.5,
      rating_count: 12,
      data_source: "curated_seed",
      categories: [{ id: 1, name: "Nature", slug: "nature", description: "" }],
      attractions: [
        {
          id: 1,
          name: "Eravikulam National Park",
          category: "Nature",
          description: "Park",
          latitude: 10.1977,
          longitude: 77.0558,
          estimated_cost: "10",
          currency: "USD",
          suggested_duration_minutes: 120,
          opening_hours_note: "Morning",
          rating: 4.7,
          source: "curated_seed",
        },
      ],
      hotels: [],
      restaurants: [],
    } as any);

    vi.spyOn(services.reviewsApi, "list").mockResolvedValueOnce({ results: [] } as any);
    vi.spyOn(services.weatherApi, "forDestination").mockResolvedValueOnce({
      available: false,
      source: "openweathermap_error",
      is_live_forecast: false,
      destination: "Munnar",
      message: "Weather unavailable",
      current: null,
      forecast: [],
    });
    vi.spyOn(services.mapsApi, "nearbyPlaces").mockResolvedValueOnce({
      available: true,
      source: "ola_places",
      data_origin: "external_live",
      category: "all",
      cached: false,
      count: 3,
      results: [
        {
          id: "ola-tea_county",
          place_id: "ola-platform:tea_county",
          type: "hotel",
          name: "Tea County Munnar",
          category: "Hotel",
          latitude: 10.085,
          longitude: 77.061,
          source: "ola_places",
          data_origin: "external_live",
        },
        {
          id: "ola-rapsy",
          place_id: "ola-platform:rapsy",
          type: "restaurant",
          name: "Rapsy Restaurant",
          category: "Restaurant",
          latitude: 10.087,
          longitude: 77.063,
          source: "ola_places",
          data_origin: "external_live",
        },
        {
          id: "ola-blossom",
          place_id: "ola-platform:blossom",
          type: "attraction",
          name: "Blossom Hydel Park",
          category: "Park",
          latitude: 10.082,
          longitude: 77.064,
          source: "ola_places",
          data_origin: "external_live",
        },
      ],
      message: null,
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={["/destinations/munnar"]}>
                <Routes>
                  <Route path="/destinations/:slug" element={<DestinationDetailPage />} />
                </Routes>
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Attractions \(1 DB • 1 Ola\)/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Hotels \(0 DB • 1 Ola\)/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Restaurants \(0 DB • 1 Ola\)/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Hotels \(0 DB • 1 Ola\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/Database Hotels \(0\)/i)).toBeInTheDocument();
      expect(screen.getByText("Tea County Munnar")).toBeInTheDocument();
    });
  });

  it("renders WeatherPanel unavailable state with error message and Retry button", async () => {
    vi.spyOn(services.weatherApi, "forDestination").mockResolvedValueOnce({
      available: false,
      source: "openweathermap_error",
      is_live_forecast: false,
      destination: "Munnar",
      message: "OpenWeatherMap API key is invalid or unauthorized.",
      current: null,
      forecast: [],
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <WeatherPanel destinationSlug="munnar" />
      </QueryClientProvider>
    );
    await waitFor(() => {
      expect(screen.getByText(/Live Weather Unavailable/i)).toBeInTheDocument();
      expect(screen.getByText(/OpenWeatherMap API key is invalid or unauthorized/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument();
    });
  });

  it("patches nullable Ola vector style numeric expressions safely", async () => {
    const { patchNullableOlaStyleExpressions } = await import("../components/maps/OlaMapView");
    const layers = new Set(["poi", "poi_tbt", "road_crossing"]);
    const setLayoutProperty = vi.fn();
    const mockMap = {
      getLayer: (id: string) => (layers.has(id) ? { id } : undefined),
      setLayoutProperty,
    };

    const patched = patchNullableOlaStyleExpressions(mockMap);
    expect(patched).toEqual([
      "poi.symbol-sort-key",
      "poi_tbt.symbol-sort-key",
      "road_crossing.icon-rotate",
    ]);
    expect(setLayoutProperty).toHaveBeenCalledWith("poi", "symbol-sort-key", [
      "-",
      ["coalesce", ["get", "pop"], ["get", "popularity"], 0],
    ]);
    expect(setLayoutProperty).toHaveBeenCalledWith("poi_tbt", "symbol-sort-key", [
      "coalesce",
      ["get", "pop"],
      ["get", "popularity"],
      0,
    ]);
    expect(setLayoutProperty).toHaveBeenCalledWith("road_crossing", "icon-rotate", [
      "to-number",
      ["get", "angle"],
      0,
    ]);
  });

  it("rejects missing and placeholder destination slugs like NA without calling APIs", async () => {
    expect(services.isValidDestinationSlug("munnar")).toBe(true);
    expect(services.isValidDestinationSlug("new-york")).toBe(true);
    expect(services.isValidDestinationSlug("rio_de_janeiro")).toBe(true);
    for (const bad of ["", "   ", null, undefined, "NA", "na", "N/A", "null", "undefined", "none", "NaN", "../etc"]) {
      expect(services.isValidDestinationSlug(bad)).toBe(false);
    }

    await expect(services.destinationsApi.detail("NA")).rejects.toThrow(/Invalid destination slug/i);
    await expect(services.mapsApi.nearbyPlaces("NA")).rejects.toThrow(/Invalid destination slug/i);
    await expect(services.weatherApi.forDestination("NA")).rejects.toThrow(/Invalid destination slug/i);

    const detailSpy = vi.spyOn(services.destinationsApi, "detail");
    const nearbySpy = vi.spyOn(services.mapsApi, "nearbyPlaces");
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={["/destinations/NA"]}>
                <Routes>
                  <Route path="/destinations/:slug" element={<DestinationDetailPage />} />
                </Routes>
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Invalid destination slug/i)).toBeInTheDocument();
    });
    expect(detailSpy).not.toHaveBeenCalled();
    expect(nearbySpy).not.toHaveBeenCalled();
    detailSpy.mockRestore();
    nearbySpy.mockRestore();
  });

  it("supports HotelsRestaurantsPage current-location vs destination modes, address sanitization, and map deep-links", async () => {
    expect(services.formatDisplayAddress("NA")).toBe("Address unavailable");
    expect(services.formatDisplayAddress("N/A")).toBe("Address unavailable");
    expect(services.formatDisplayAddress("null")).toBe("Address unavailable");
    expect(services.formatDisplayAddress("undefined")).toBe("Address unavailable");
    expect(services.formatDisplayAddress("")).toBe("Address unavailable");
    expect(services.formatDisplayAddress("MG Road, Munnar")).toBe("MG Road, Munnar");

    const { HotelsRestaurantsPage } = await import("../pages/HotelsRestaurantsPage");
    const mockGeo = {
      getCurrentPosition: vi.fn((success) =>
        success({ coords: { latitude: 17.385, longitude: 78.4867 } })
      ),
    };
    Object.defineProperty(navigator, "geolocation", { value: mockGeo, configurable: true });

    vi.spyOn(services.mapsApi, "geocodeReverse").mockResolvedValue({
      available: true,
      source: "ola_geocoding",
      cached: false,
      result: {
        display_name: "Abids, Hyderabad, Telangana, 500001, India",
        city: "Hyderabad",
        latitude: 17.385,
        longitude: 78.4867,
      },
      message: null,
    } as any);

    const coordsSpy = vi.spyOn(services.mapsApi, "nearbyPlacesByCoords").mockResolvedValue({
      available: true,
      source: "ola_places",
      data_origin: "external_live",
      category: "hotel",
      cached: false,
      count: 1,
      results: [
        {
          id: "ola-gps-h1",
          place_id: "ola-platform:gps-h1",
          type: "hotel",
          name: "Central City Stay",
          category: "Hotel",
          address: "NA",
          latitude: 17.39,
          longitude: 78.49,
          rating: null,
          source: "ola_places",
          data_origin: "external_live",
          metadata: { distance_meters: "450" },
        },
      ],
    });

    vi.spyOn(services.destinationsApi, "list").mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 1,
          name: "Munnar",
          slug: "munnar",
          country: "India",
          region: "Kerala",
          short_tagline: "Tea hills",
          image_url: "",
          estimated_daily_budget: "75",
          currency: "USD",
          popularity_score: 90,
          average_rating: 4.5,
          rating_count: 10,
          is_featured: true,
          categories: [{ id: 1, name: "Nature", slug: "nature", description: "", icon_name: "trees" }],
        } as any,
      ],
    });
    vi.spyOn(services.destinationsApi, "hotels").mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    vi.spyOn(services.destinationsApi, "restaurants").mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    vi.spyOn(services.destinationsApi, "attractions").mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 1,
          destination: 1,
          destination_name: "Munnar",
          name: "Eravikulam National Park",
          category: "Sightseeing",
          description: "Mountain wildlife sanctuary",
          estimated_cost: "10",
          currency: "USD",
          rating: 4.4,
        } as any,
      ],
    });
    const destNearbySpy = vi.spyOn(services.mapsApi, "nearbyPlaces").mockImplementation(async (_slug, cat) => ({
      available: true,
      source: "ola_places",
      data_origin: "external_live",
      category: cat || "hotel",
      cached: false,
      count: 1,
      results: [
        {
          id: `ola-${cat}-1`,
          place_id: `ola-platform:${cat}-1`,
          type: (cat === "restaurant" ? "restaurant" : cat === "attraction" ? "attraction" : "hotel") as any,
          name:
            cat === "restaurant"
              ? "Saravana Bhavan"
              : cat === "attraction"
                ? "Munnar Rose Garden"
                : "Tea County Munnar",
          category: cat === "restaurant" ? "Restaurant" : cat === "attraction" ? "Tourist Attraction" : "Hotel",
          address: "Munnar, Kerala",
          latitude: 10.086,
          longitude: 77.065,
          rating: null,
          source: "ola_places",
          data_origin: "external_live",
          metadata: { distance_meters: "669" },
        },
      ],
    }));

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter>
                <HotelsRestaurantsPage />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    // 1. Current location mode uses actual GPS coords and reverse-geocoded area
    await waitFor(() => {
      expect(screen.getByText(/Live Places Near Hyderabad/i)).toBeInTheDocument();
      expect(screen.getByText("Central City Stay")).toBeInTheDocument();
      expect(screen.getByText("Address unavailable")).toBeInTheDocument();
    });
    expect(coordsSpy).toHaveBeenCalledWith(17.385, 78.4867, "hotel", 5000, 20, expect.anything());
    expect(destNearbySpy).not.toHaveBeenCalled();

    // 2. Switch to Destination mode -> uses selected destination coordinates & deep-link
    fireEvent.click(screen.getByRole("button", { name: /Search a Destination/i }));
    await waitFor(() => {
      expect(screen.getByText(/Live Places Near Munnar/i)).toBeInTheDocument();
      expect(screen.getByText("Tea County Munnar")).toBeInTheDocument();
      const mapLink = screen.getByRole("link", { name: /View on Interactive Map/i });
      expect(mapLink).toHaveAttribute(
        "href",
        "/destinations/munnar?tab=map&category=hotel&place=ola-platform%3Ahotel-1"
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /^Restaurants$/i }));
    await waitFor(() => {
      expect(screen.getByText("Saravana Bhavan")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Attractions$/i }));
    await waitFor(() => {
      expect(screen.getByText("Eravikulam National Park")).toBeInTheDocument();
      expect(screen.getByText("Munnar Rose Garden")).toBeInTheDocument();
      expect(screen.getByText(/Database Catalog \(1\)/i)).toBeInTheDocument();
    });

    expect(destNearbySpy).toHaveBeenCalledWith("munnar", "hotel", 5000, expect.anything());
    expect(destNearbySpy).toHaveBeenCalledWith("munnar", "restaurant", 5000, expect.anything());
    expect(destNearbySpy).toHaveBeenCalledWith("munnar", "attraction", 5000, expect.anything());
    coordsSpy.mockRestore();
    destNearbySpy.mockRestore();
  });

  it("handles denied browser geolocation without falling back to Munnar", async () => {
    const { HotelsRestaurantsPage } = await import("../pages/HotelsRestaurantsPage");
    const mockGeo = {
      getCurrentPosition: vi.fn((_ok, errCb) =>
        errCb({ code: 1, PERMISSION_DENIED: 1, TIMEOUT: 3 })
      ),
    };
    Object.defineProperty(navigator, "geolocation", { value: mockGeo, configurable: true });
    const destNearbySpy = vi.spyOn(services.mapsApi, "nearbyPlaces");

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter>
                <HotelsRestaurantsPage />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Current Location Unavailable/i)).toBeInTheDocument();
      expect(screen.getByText(/Location permission was denied/i)).toBeInTheDocument();
    });
    expect(destNearbySpy).not.toHaveBeenCalled();
    destNearbySpy.mockRestore();
  });

  it("normalizes external website URLs and never renders NA links in PlaceDetailsPanel", async () => {
    expect(services.normalizeExternalWebsite("https://example-hotel.com/info")).toBe(
      "https://example-hotel.com/info"
    );
    expect(services.normalizeExternalWebsite("example-hotel.com/info")).toBe(
      "https://example-hotel.com/info"
    );
    for (const bad of [
      "NA",
      "N/A",
      "null",
      "undefined",
      "none",
      "",
      null,
      undefined,
      "/destinations/munnar",
      "http://localhost:5173/destinations/munnar",
      "javascript:alert(1)",
    ]) {
      expect(services.normalizeExternalWebsite(bad)).toBeNull();
    }

    const { PlaceDetailsPanel } = await import("../components/maps/OlaMapControls");
    const { rerender } = render(
      <PlaceDetailsPanel
        placeDetails={{
          place_id: "ola-platform:5000048418622",
          name: "Munnar Town",
          type: "attraction",
          category: "Tourist Attraction",
          formatted_address: "Nullatanni, Munnar, Kerala",
          latitude: 10.0887,
          longitude: 77.0594,
          rating: 0,
          user_rating_count: 0,
          phone: "NA",
          website: "NA",
          source: "ola_places",
        }}
        detailsLoading={false}
        detailsError={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText("Munnar Town")).toBeInTheDocument();
    expect(screen.getByText(/Website unavailable/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Website/i })).not.toBeInTheDocument();

    rerender(
      <PlaceDetailsPanel
        placeDetails={{
          place_id: "ola-platform:valid-site",
          name: "Tea Estate Resort",
          type: "hotel",
          category: "Hotel",
          formatted_address: "Munnar, Kerala",
          latitude: 10.09,
          longitude: 77.06,
          rating: 4.5,
          user_rating_count: 120,
          phone: "+91 4865 230000",
          website: "example-resort.in/stay",
          source: "ola_places",
        }}
        detailsLoading={false}
        detailsError={null}
        onClose={() => {}}
      />
    );
    const link = screen.getByRole("link", { name: /Website/i });
    expect(link).toHaveAttribute("href", "https://example-resort.in/stay");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("falls back to placeholder image when DestinationCard image fails to load", async () => {
    const { DestinationCard, DESTINATION_FALLBACK_IMAGE } = await import(
      "../components/destinations/DestinationCard"
    );
    render(
      <MemoryRouter>
        <DestinationCard
          destination={{
            id: 2,
            name: "Hyderabad",
            slug: "hyderabad",
            country: "India",
            region: "Telangana",
            short_tagline: "Nizam heritage",
            description: "Historic capital",
            image_url: "https://example.invalid/broken.jpg",
            estimated_daily_budget: "3200",
            currency: "INR",
            popularity_score: 88,
            average_rating: 0,
            rating_count: 0,
            is_featured: true,
            is_verified_info: false,
            categories: [],
          } as any}
        />
      </MemoryRouter>
    );
    const img = screen.getByRole("img", { name: /Hyderabad, India/i });
    fireEvent.error(img);
    expect(img).toHaveAttribute("src", DESTINATION_FALLBACK_IMAGE);
  });

  it("formats INR currency with Indian grouping and hides fake 0 km routes", async () => {
    const { formatCurrency } = await import("../utils/currency");
    expect(formatCurrency(0, "INR")).toBe("₹0");
    expect(formatCurrency(2500, "INR")).toBe("₹2,500");
    expect(formatCurrency(12500, "INR")).toBe("₹12,500");
    expect(formatCurrency(165, "USD")).toBe("$165");

    const { RoutePlannerSection } = await import("../components/maps/OlaMapControls");
    render(
      <RoutePlannerSection
        showRoute={false}
        routeChoices={[]}
        originId=""
        destinationId=""
        interactiveProfile="driving"
        requestAlternatives={false}
        routeActive
        routeValidationError={null}
        effectiveRouteLoading={false}
        interactiveRouteErrorMsg={null}
        effectiveRoadRoute={{
          available: true,
          source: "ola_routes",
          profile: "driving",
          travel_mode: "driving",
          distance_km: 0,
          duration_minutes: 0,
          geometry: [],
          segments: [],
        }}
        selectedAlternativeIdx={0}
        displayedDistanceKm={0}
        displayedDurationMins={0}
        displayedSegments={[]}
        onOriginChange={() => {}}
        onDestinationChange={() => {}}
        onInteractiveProfileChange={() => {}}
        onAlternativesChange={() => {}}
        onClearRoute={() => {}}
        onCalculateInteractiveRoute={() => {}}
        onSelectAlternative={() => {}}
        onRetryInteractiveRoute={() => {}}
      />
    );
    expect(screen.getByText(/did not return a valid route distance and duration/i)).toBeInTheDocument();
    expect(screen.queryByText(/0 km • Est\. 0 mins/i)).not.toBeInTheDocument();
  });

  it("resolves real coordinates via geocodeSearch when distinct Goa places share placeholder coords", async () => {
    vi.stubEnv("VITE_OLA_MAPS_API_KEY", "test-ola-browser-key");
    vi.spyOn(services.mapsApi, "config").mockResolvedValue({
      provider: "ola_maps",
      api_enabled: true,
      configured: true,
      places_configured: true,
      geocoding_configured: true,
      routes_configured: true,
      style_url: "https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json",
    } as any);
    vi.spyOn(services.mapsApi, "trackMapLoad").mockResolvedValue({
      allowed: true,
      source: "ola_maps",
      message: null,
      usage: { month: "2026-12", api_enabled: true, enforce_limit: true, monthly_soft_limit: 50000, counters: {}, remaining: {}, warning_buckets: [] },
    });
    const geoSpy = vi.spyOn(services.mapsApi, "geocodeSearch").mockImplementation(async (q) => {
      if (q.toLowerCase().includes("morjim")) {
        return {
          available: true,
          source: "ola_geocoding",
          results: [{ place_id: "ola:morjim", display_name: "Morjim, Goa", latitude: 15.629975, longitude: 73.733758 }],
        } as any;
      }
      return {
        available: true,
        source: "ola_geocoding",
        results: [{ place_id: "ola:lalit", display_name: "The Lalit Golf And Spa Resort Goa", latitude: 14.991116, longitude: 74.039899 }],
      } as any;
    });
    const dirSpy = vi.spyOn(services.mapsApi, "calculateDirections").mockResolvedValue({
      available: true,
      source: "ola_routes",
      profile: "driving",
      travel_mode: "driving",
      distance_km: 96.54,
      duration_minutes: 96.5,
      geometry: [[15.629975, 73.733758], [14.991116, 74.039899]],
      segments: [],
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <InteractiveMapView
          center={{ name: "Goa", latitude: 15.299327, longitude: 74.123996 }}
          destinationSlug="goa"
          markers={[
            {
              id: "ola-morjim",
              place_id: "ola-platform:5000059867812",
              type: "hotel",
              name: "Morjim",
              latitude: 15.2993,
              longitude: 74.1239,
              source: "ola_places",
              data_origin: "database",
            },
            {
              id: "ola-lalit",
              place_id: "ola-platform:5000065767497",
              type: "hotel",
              name: "The Lalit Golf And Spa Resort",
              latitude: 15.2993,
              longitude: 74.1239,
              source: "ola_places",
              data_origin: "database",
            },
          ]}
        />
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Get Ola Route/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Origin and destination must be different locations/i)).not.toBeInTheDocument();
      expect(screen.getByText(/96\.54 km/i)).toBeInTheDocument();
      expect(screen.getByText(/96\.5 mins/i)).toBeInTheDocument();
    });
    expect(geoSpy).toHaveBeenCalledTimes(2);
    expect(dirSpy).toHaveBeenCalledWith(
      [
        { latitude: 15.629975, longitude: 73.733758 },
        { latitude: 14.991116, longitude: 74.039899 },
      ],
      "driving",
      false
    );
    geoSpy.mockRestore();
    dirSpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it("syncs resolved Nerul -> Panaji coordinates onto rendered R/C marker elements and bounds", async () => {
    vi.stubEnv("VITE_OLA_MAPS_API_KEY", "test-ola-browser-key");
    vi.spyOn(services.mapsApi, "config").mockResolvedValue({
      provider: "ola_maps",
      api_enabled: true,
      configured: true,
      places_configured: true,
      geocoding_configured: true,
      routes_configured: true,
      style_url: "https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json",
    } as any);
    vi.spyOn(services.mapsApi, "trackMapLoad").mockResolvedValue({
      allowed: true,
      source: "ola_maps",
      message: null,
      usage: { month: "2026-12", api_enabled: true, enforce_limit: true, monthly_soft_limit: 50000, counters: {}, remaining: {}, warning_buckets: [] },
    });
    const geoSpy = vi.spyOn(services.mapsApi, "geocodeSearch").mockImplementation(async (q) => {
      if (q.toLowerCase().includes("nerul")) {
        return {
          available: true,
          source: "ola_geocoding",
          results: [{ place_id: "ola:nerul", display_name: "Nerul, Goa", latitude: 15.5122, longitude: 73.7764 }],
        } as any;
      }
      return {
        available: true,
        source: "ola_geocoding",
        results: [{ place_id: "ola:panaji", display_name: "Panaji, Goa", latitude: 15.4909, longitude: 73.8278 }],
      } as any;
    });
    const dirSpy = vi.spyOn(services.mapsApi, "calculateDirections").mockResolvedValue({
      available: true,
      source: "ola_routes",
      profile: "driving",
      travel_mode: "driving",
      distance_km: 11.61,
      duration_minutes: 17.2,
      geometry: [
        [15.5122, 73.7764],
        [15.4909, 73.8278],
      ],
      segments: [],
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <InteractiveMapView
          center={{ name: "Goa", latitude: 15.299327, longitude: 74.123996 }}
          destinationSlug="goa"
          markers={[
            {
              id: "ola-nerul",
              place_id: "ola-platform:nerul",
              type: "restaurant",
              name: "Nerul Goa",
              latitude: 15.2993,
              longitude: 74.1239,
              source: "ola_places",
              data_origin: "database",
            },
            {
              id: "ola-panaji",
              place_id: "ola-platform:panaji",
              type: "hotel",
              name: "Panaji",
              latitude: 15.2993,
              longitude: 74.1239,
              source: "ola_places",
              data_origin: "database",
            },
          ]}
        />
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Get Ola Route/i }));
    await waitFor(() => {
      expect(screen.getByText(/11\.61 km/i)).toBeInTheDocument();
      expect(screen.getByText(/17\.2 mins/i)).toBeInTheDocument();
    });

    // Verify rendered polyline contains the real northern Goa endpoints in [lat, lng] data-points
    const poly = screen.getByTestId("ola-polyline");
    const pts = JSON.parse(poly.getAttribute("data-points") || "[]");
    expect(pts).toEqual([
      [15.5122, 73.7764],
      [15.4909, 73.8278],
    ]);

    expect(geoSpy).toHaveBeenCalledTimes(2);
    expect(dirSpy).toHaveBeenCalledWith(
      [
        { latitude: 15.5122, longitude: 73.7764 },
        { latitude: 15.4909, longitude: 73.8278 },
      ],
      "driving",
      false
    );
    geoSpy.mockRestore();
    dirSpy.mockRestore();
    vi.unstubAllEnvs();
  });
});
