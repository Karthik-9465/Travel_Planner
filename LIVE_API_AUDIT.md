# VoyageAI — Live API & Data-Origin Audit

**Date:** 2026-12-20  
**Purpose:** Distinguish genuinely **Live API** data from **Cached API** data, **Database / Curated Seed** data, and **Mock** data (used strictly in automated tests). No API keys or secrets are logged or printed.

---

## 1. Live External API Probe Results (Fresh Run — 2026-12-20)

| Provider | Operation / Endpoint | Status | `cached` | Evidence (Sanitized) | Known Upstream Limitations |
|---|---|---|---|---|---|
| **Ola Maps** | Config (`oauth_client_credentials`) | **PASS (LIVE)** | N/A | `configured=True`, `api_enabled=True`, `provider=ola_maps` | — |
| **Ola Maps** | Nearby Search (`nearbysearch/advanced`, Munnar `10.0889, 77.0595`, `5000m`, `all`) | **PASS (LIVE)** | `false` | `source=ola_places`, **20 results** (`5` Tourist Attraction, `5` Hotel, `5` Restaurant, `5` Cafe). Sample: `Munnar Town` (`Nullatanni, Munnar, Kerala, 685612, India`, `rating: null`). | Returns state-center placeholder coords (`15.299300, 74.123900`) for some Goa POIs; upstream sends `0` ratings (sanitized to `null`) and some miscategorized POIs. |
| **Ola Maps** | Place Details (`ola-platform:5000048418622`) | **PASS (LIVE)** | `false` | `available=True`, `cached=false` (sanitized fields returned under nested provider structure). | Upstream returns `"NA"` for missing website/phone and `0` for unrated places (sanitized cleanly by backend & frontend). |
| **Ola Maps** | Forward Geocoding (`Munnar Tea Museum`) | **PASS (LIVE)** | `false` | `available=True`, **3 results** | — |
| **Ola Maps** | Reverse Geocoding (`10.0889, 77.0595`) | **PASS (LIVE)** | `false` | `available=True`, payload returned under `result` key | — |
| **Ola Maps** | Directions (`Nerul Goa → Panaji`, `driving`, `compute_alternatives=True`) | **PASS (LIVE)** | `false` | `source=ola_routes`, **`11.61 km`**, **`17.2 mins`**, **`25` steps**, **`2` alternative routes**, **`353` geometry points** | Upstream aliases `cycling` and `two_wheeler` ETA/distance to `driving`. |
| **Ola Maps** | Vector Style / Tiles | **NOT TESTED (Browser)** | — | Previously verified z14 style patch in `OlaMapView.tsx` for nullable `pop` property | Needs manual browser zoom check (z12 → z14). |
| **OpenWeatherMap** | Current + 5-day Forecast (`Munnar`) | **PASS (LIVE)** | `null` | `available=True`, `is_live_forecast=True`, `source=openweathermap`, `temp_c=23.7`, `feels_like_c=23.07`, `humidity=36%`, `wind_speed_ms=1.38`, `overcast clouds`, `5` forecast days starting `2026-12-20` | — |
| **Groq LLM** | Chat Completions (`https://api.groq.com/openai/v1`, `openai/gpt-oss-20b`) | **PASS (LIVE)** | N/A | **HTTP 200**, `has_content=True`, `content_preview="OK"` (`max_tokens=4000` in service config) | Reasoning model needs sufficient `max_tokens` to emit final content. |
| **Wikimedia Commons** | 25 Destination Image URLs (HEAD check) | **PASS (LIVE)** | N/A | **25/25 HTTP 200** with `Content-Type: image/*`, `0` failures | External dependency; SVG `onError` fallback protects UI. Consider CDN mirroring for production. |

---

## 2. Live vs Cached vs Database vs Curated vs Mock Matrix

| Feature | Primary Data Origin | Honest Fallback / Offline Behaviour | Notes |
|---|---|---|---|
| **Authentication & Profiles** | **Database** (`SQLite` dev / `MySQL` prod) | 401/400 validation errors | No mock auth. |
| **Destinations Catalog (25 Indian cities)** | **Curated / Seeded Database** | Empty / error state | Idempotent `seed_indian_destinations`; `estimated_daily_budget` in `INR`. |
| **Destination Photos** | **External Static URLs** (Wikimedia Commons) | Inline SVG `onError` fallback | All 25 verified HTTP 200 `image/*`. |
| **DB Attractions / Hotels / Restaurants** | **Database** (`3` Munnar attractions; `0` hotels, `0` restaurants) | Honest empty state | Clearly separated from live Ola Places in UI. |
| **Nearby Places (Hotels & Dining / Map)** | **Live API** (Ola Maps) → **Cached API** (Django cache) | Honest unavailable banner + Retry | UI badges distinguish **Live Ola Places**, **Cached Ola Places**, and **Database Catalog**. |
| **Place Details (website, phone, rating)** | **Live API** (Ola Maps) → **Cached API** | `"Website unavailable"` / `"Address unavailable"` / omits `0` rating | Never falls back to `/destinations/NA`. |
| **Geocoding & Reverse Geocoding** | **Live API** (Ola Maps) → **Cached API** | Honest error / manual city search | Auto-resolves Goa placeholder coords before routing. |
| **Road Routes & Alternatives** | **Live API** (Ola Maps) → **Cached API** | Honest error + Retry; rejects `<20m` same-location and `0`-distance upstream replies | Cached invalid entries auto-evicted. |
| **Weather & 5-Day Forecast** | **Live API** (OpenWeatherMap) → **Cached API** | Honest `is_live_forecast=false` unavailable message | Never fabricates weather values. |
| **AI Travel Assistant** | **Live API** (Groq LLM) + **Database** (history/trips) | Honest error + Retry button | No mock AI responses. |
| **Itinerary Generation** | **Rule/Catalog-Based Logic** (Backend + DB) | N/A | Honest: not LLM-generated by default. |
| **Recommendations** | **Database** (Content-based + popularity fallback) | Cold-start honesty (`collaborative_active=False`) | Activates collaborative filtering once real ratings exist (`0` currently). |
| **Automated Tests (`pytest` / `vitest`)** | **Mocked HTTP / JSDOM** | N/A | Strictly isolated to test files; zero mocks in production code. |

---

## 3. Security Check
- **Server Keys in Frontend Source/Bundle:** **0 found** (`frontend/src` and `frontend/dist/assets/*.js` scanned).
- **Proxy Architecture:** Ola Maps OAuth credentials, OpenWeatherMap key, and Groq LLM key remain strictly server-side in Django `.env`.
- **Active Local Config Warning:** `config.settings.dev` is active (`DEBUG=True`, `ALLOWED_HOSTS=['*']`, SQLite, insecure cookies). `CORS_ALLOW_ALL_ORIGINS=False` and `SECRET_KEY` is **not** using the default insecure string.
