# VoyageAI — End-to-End Functional Test Report

**Date:** 2026-12-20  
**Project Root:** `C:\Users\Karth\OneDrive\Desktop\Travel_Planner`  
**Frontend:** React 18 + TypeScript + Vite (`tsc --noEmit`, `vitest`, `vite build`)  
**Backend:** Django 5.1.4 + DRF + SimpleJWT + SQLite (dev) / MySQL (prod)

> **Evidence Standard:** Every status below reflects actual evidence gathered in this audit run. Automated tests use JSDOM/mocked HTTP where applicable; live upstream API calls are reported separately in [LIVE_API_AUDIT.md](file:///c:/Users/Karth/OneDrive/Desktop/Travel_Planner/LIVE_API_AUDIT.md). Chrome DevTools MCP is not connected in this environment, so visual browser-only interactions are explicitly marked **NOT TESTED** rather than assumed passing.

---

## 1. Automated Suite Summary

| Suite | Command | Result | Duration / Notes |
|---|---|---|---|
| Django System Check | `.\.venv\Scripts\python.exe manage.py check` | **PASS** | `0 issues (0 silenced)` |
| Migrations Drift Check | `.\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run` | **PASS** | `No changes detected` |
| Backend Pytest Suite | `.\.venv\Scripts\pytest.exe -v` (`config.settings.test`) | **PASS** | **53 passed, 0 failed**, 64 warnings (36.21s) |
| TypeScript Check | `npx tsc --noEmit` | **PASS** | 0 errors |
| Frontend Vitest Suite | `npm test -- --run` | **PASS** | **26 passed, 0 failed** (16.85s) |
| Frontend Production Build | `npm run build` (`tsc -b && vite build`) | **PASS** | Built cleanly in 44.75s (large chunk warnings: `maplibre-gl` 1.01 MB, `OlaMaps` 774 KB) |
| Secret Leak Scan | PowerShell scan on `frontend/src` & `frontend/dist/assets/*.js` | **PASS** | 0 leaked server keys (`gsk_`, `OLA_CLIENT_SECRET`, `OPENWEATHER_API_KEY`, `DJANGO_SECRET_KEY`) |

---

## 2. Feature & Route Inventory

### Frontend Routes (`frontend/src/App.tsx`)
- **Public:** `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/destinations`, `/destinations/:slug`, `/stays-dining`, `/trips/shared/:token`
- **Protected (`ProtectedRoute`):** `/onboarding`, `/dashboard`, `/recommendations`, `/trips`, `/trips/:id`, `/wishlist`, `/assistant`, `/profile`
- **Admin (`AdminRoute`):** `/admin`

### Backend API Modules (`backend/config/urls.py`)
- `/api/health/`, `/api/v1/schema/`, `/api/v1/docs/`, `/api/v1/redoc/`
- `/api/v1/auth/` (`register`, `login`, `refresh`, `logout`, `me`, `change-password`, `verify-email`, `resend-verification`, `password-reset`, `password-reset/confirm`)
- `/api/v1/profiles/` (`me`, `preferences`, `onboarding`)
- `/api/v1/destinations/` (`categories`, `catalog`, `attractions`, `hotels`, `restaurants`)
- `/api/v1/recommendations/` (`me`, `preview`, `evaluate`)
- `/api/v1/trips/` (CRUD + `shared/<uuid:share_token>/`)
- `/api/v1/itineraries/` (`trip/<id>/`, `trip/<id>/days/<n>/regenerate/`, `activities`)
- `/api/v1/budgets/` (`summary/<trip_id>/`, `expenses`)
- `/api/v1/weather/` (`destination/<slug>/`)
- `/api/v1/maps/` (`config`, `usage`, `usage/map-load`, `nearby`, `destination/<slug>/markers|places|nearby`, `places/autocomplete|photo|<place_id>`, `geocode/search|reverse`, `directions`, `trip/<id>/route`)
- `/api/v1/chatbot/` (`status`, `conversations`)
- `/api/v1/reviews/` (`rate`, `items`)
- `/api/v1/wishlist/` (`items`, `saved-trips`)
- `/api/v1/analytics/` (`dashboard`, `admin/overview|users|reviews`)

---

## 3. Functional Test Matrix

| Area | Feature / Scenario | Status | Evidence |
|---|---|---|---|
| **Authentication** | Register, login, JWT access/refresh, logout, protected routes | **PASS** | `tests/test_auth.py::test_register_login_refresh_logout_and_protected_route` |
| **Authentication** | Email verification & password reset flow | **PASS** | `tests/test_auth.py::test_email_verification_and_password_reset_flow` |
| **Authentication** | Invalid credentials, validation edge cases | **PASS** | `tests/test_phase1_api_audit.py::test_phase1_step2_auth_edge_cases` |
| **Authentication** | Browser session persistence across reload | **NOT TESTED** | No connected browser automation (Chrome DevTools MCP unavailable) |
| **Destinations** | 25 Indian destinations seeded idempotently (Munnar preserved) | **PASS** | `tests/test_indian_destinations_seed.py` + DB check (`25 active / 25 total`, all `INR`) |
| **Destinations** | Listing, search, region/category/budget filters, detail page | **PASS** | `tests/test_phase1_api_audit.py` + `tests/test_indian_destinations_seed.py` |
| **Destinations** | All 25 destination image URLs reachable & valid `image/*` | **PASS** | Live HEAD probe: **25/25 HTTP 200**, `0` failed |
| **Destinations** | Visual rendering of images & card layout in browser | **NOT TESTED** | Manual browser verification required |
| **Hotels & Dining** | Current-location vs destination mode, address sanitization, deep-links | **PASS** | `vitest`: `HotelsRestaurantsPage` test passed |
| **Hotels & Dining** | Live nearby discovery (`munnar`, 5 km, `all`) | **PASS** | Live probe: **20 live Ola results** (`5` each: Attraction, Hotel, Restaurant, Cafe), `cached: false` |
| **Hotels & Dining** | Real browser geolocation allow/deny prompt | **NOT TESTED** | Manual browser verification required |
| **Ola Maps** | Config, usage tracking, DB markers, error handling, OAuth | **PASS** | `tests/test_maps_ola.py` (13 tests passed) + live config `oauth_client_credentials` |
| **Ola Maps** | Nearby search, dedup, caching, place details sanitization | **PASS** | `tests/test_maps_ola.py` + live probe (`Munnar Town` `rating: null`) |
| **Ola Maps** | Forward & reverse geocoding | **PASS** | Live probe: forward (`3` results) & reverse (`available: true`), both `cached: false` |
| **Ola Maps** | Point-to-point directions, alternatives, instructions, polyline | **PASS** | Live probe: `Nerul → Panaji` `11.61 km / 17.2 mins`, `25 steps`, `2 alts`, `353 pts` |
| **Ola Maps** | Same-location & zero-distance rejection without caching | **PASS** | `tests/test_maps_ola.py::test_calculate_route_rejects_same_location_and_zero_distance_without_caching` |
| **Ola Maps** | Route Planner UI controls, step list, mode change | **PASS** | `vitest`: 26/26 passed (`stepsExpanded` defaulted `true` for immediate visibility) |
| **Ola Maps** | Vector tile rendering (z12–z14), marker drag/pan/zoom | **NOT TESTED** | Manual browser verification required |
| **Weather** | Current + 5-day forecast (OpenWeatherMap) | **PASS** | Live probe for Munnar: `23.7°C`, feels like `23.07°C`, humidity `36%`, wind `1.38 m/s`, `5` days |
| **AI Assistant** | Status, auth, CRUD, history, ownership/staff isolation, rate limit | **PASS** | `chatbot_api_tests.py` + `chatbot_security_tests.py` + `chatbot_error_tests.py` (25 tests) |
| **AI Assistant** | Live Groq LLM completion | **PASS** | Live probe: **HTTP 200**, `openai/gpt-oss-20b`, `has_content: true` |
| **Trips & Itinerary** | Create, read, update, delete, duplicate, share token, day regeneration | **PASS** | `tests/test_trips_itinerary_budget.py` + `tests/test_phase1_api_audit.py` |
| **Budgets & Expenses** | Summary, category breakdown, ownership isolation, INR formatting | **PASS** | `pytest` + `vitest` (`formatCurrency` in `en-IN`) |
| **Recommendations** | Cold-start honesty (`collaborative_active=False` with 0 ratings) | **PASS** | `tests/test_recommendations.py` (2 tests) |
| **Wishlist** | Save/remove destinations, saved trip folders, unique constraints | **PASS** | `tests/test_integrations_wishlist_reviews_admin.py` |
| **Responsive UI** | Desktop / laptop / tablet / mobile visual layout & scrollbars | **NOT TESTED** | Manual browser verification required |

---

## 4. Database Snapshot (`db.sqlite3` — Preserved, Untouched)
- `User`: 4 (only `id=1` superuser has no `UserProfile`, expected)
- `UserProfile` / `TravelPreference`: 3 / 3 (profiles `2` & `3` store `USD`; profile `4` stores `INR`)
- `Destination`: 25 active / 25 total (all `INR`)
- `DestinationCategory`: 7
- `Attraction`: 3 (all `munnar`) | `Hotel`: 0 | `Restaurant`: 0
- `Trip`: 1 | `Itinerary`: 1 | `ItineraryDay`: 5 | `ItineraryActivity`: 15
- `Expense`: 0 | `Wishlist`: 1 | `SavedTrip`: 0
- `DestinationReview`: 0 | `DestinationRating`: 0
- `ChatConversation`: 1 | `ChatMessage`: 2

---

## 5. Known Limitations & Warnings
1. **No automated browser run:** Chrome DevTools MCP is disconnected, so visual checks (vector tiles, responsive layout, geolocation prompts, route pin positions) remain manual.
2. **Django/DRF warnings (64):** Missing `backend/staticfiles/` dir, `min_value` DecimalField float literal, Django 6 `drf_format_suffix` converter deprecation.
3. **Vite bundle size warning:** `maplibre-gl` (1.01 MB) and `OlaMaps` (774 KB) exceed 500 KB minified.
4. **Dev settings active locally:** `DEBUG=True`, `ALLOWED_HOSTS=['*']`, SQLite, insecure cookies. Must deploy with `config.settings.prod`.
