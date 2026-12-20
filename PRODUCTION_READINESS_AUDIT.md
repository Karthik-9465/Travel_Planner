# VoyageAI — Production Readiness Audit

**Date:** 2026-12-20  
**Project Root:** `C:\Users\Karth\OneDrive\Desktop\Travel_Planner`  
**Overall Verdict:** **Staging / Demo Ready — NOT Yet Production Ready**  
Core backend APIs, live Ola Maps integrations, live OpenWeatherMap, live Groq LLM configuration, authentication/authorization tests, and the 25-destination Indian catalog are operational and passing automated tests. Production deployment requires hardening settings (`DEBUG=False`, MySQL, HTTPS/secure cookies, `collectstatic`), addressing upstream Ola Maps data-quality quirks, expanding curated DB content if offline fallback is needed, and completing manual browser QA across viewports and zoom levels.

---

## 1. Automated Test & Build Results (Re-verified 2026-12-20)

| Suite | Command | Result | Notes |
|---|---|---|---|
| Django System Check | `.\.venv\Scripts\python.exe manage.py check` | **PASS** | `0 issues (0 silenced)` |
| Migrations Drift Check | `.\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run` | **PASS** | `No changes detected` |
| Backend Pytest Suite | `.\.venv\Scripts\pytest.exe -v` (`config.settings.test`) | **PASS** | **53 passed, 0 failed**, 64 warnings (36.21s) |
| TypeScript Check | `npx tsc --noEmit` | **PASS** | 0 errors |
| Frontend Unit Tests | `npm test -- --run` | **PASS** | **26 passed, 0 failed** (16.85s) |
| Frontend Production Build | `npm run build` (`tsc -b && vite build`) | **PASS** | Built cleanly in 44.75s (large-chunk warnings for `maplibre-gl` 1.01 MB and `OlaMaps` 774 KB) |
| Frontend Secret Scan | Static scan (`src/` & `dist/assets/*.js`) | **PASS** | 0 leaked server keys |

> **Important:** Full test matrix and live API breakdown are documented in [E2E_TEST_REPORT.md](file:///c:/Users/Karth/OneDrive/Desktop/Travel_Planner/E2E_TEST_REPORT.md) and [LIVE_API_AUDIT.md](file:///c:/Users/Karth/OneDrive/Desktop/Travel_Planner/LIVE_API_AUDIT.md). All upstream probes (`Ola Maps` nearby/details/geocode/directions, `OpenWeatherMap` Munnar, `Groq LLM`, and 25/25 destination images) were **re-verified live on 2026-12-20** with `cached: false`. Manual browser verification remains pending (Chrome DevTools MCP is not connected).

---

## 2. Database Snapshot (SQLite — `db.sqlite3`)

| Entity | Count | Details / Notes |
|---|---|---|
| `User` | 4 | — |
| `UserProfile` / `TravelPreference` | 3 / 3 | **1 user missing profile/preferences.** Legacy profiles #2 & #3 store `USD`; profile #4 stores `INR`. |
| `Destination` | 25 | All 25 active, 25 unique slugs, all stored in **`INR`**. |
| `DestinationCategory` | 7 | 6 seeded Indian categories + legacy `nature`. |
| `Attraction` | 3 | All 3 belong to `munnar` (`Eravikulam National Park`, `Munnar Tea Museum`, `Mattupetty Dam`). |
| `Hotel` / `Restaurant` | 0 / 0 | Curated DB tables empty; Hotels & Dining relies on live Ola Maps Nearby Search. |
| `Trip` | 1 | `Munnar Holiday`, `INR`, `₹15,000.00`. |
| `Itinerary` / `Day` / `Activity` | 1 / 5 / 15 | Rule/catalog-based itinerary generated for Trip #1. |
| `Expense` | 0 | No logged expenses yet. |
| `Wishlist` / `SavedTrip` | 1 / 0 | — |
| `DestinationReview` / `DestinationRating` | 0 / 0 | Collaborative filtering accurately stays in cold-start mode. |
| `ChatConversation` / `ChatMessage` | 1 / 2 | Real conversation persisted in DB. |

---

## 3. Verified Live External Integrations

| Provider | Operation | Status | Evidence | Known Limitations |
|---|---|---|---|---|
| **Ola Maps** (`oauth_client_credentials`) | Config / Usage Tracker | **LIVE** | `configured=True`, `api_enabled=True` | Usage: `dynamic_map_loads: 54`, `nearby_search: 91`, `autocomplete: 1`, `place_details: 11`, `geocoding: 19`, `directions: 33` (soft limit 50,000/API) |
| **Ola Maps** | Nearby Search (`nearbysearch/advanced`) | **LIVE HTTP 200** | Munnar `all` → 20 (`5` each category); Goa `all` → 20 | Upstream returns placeholder coords (`15.299300, 74.123900`) for several Goa POIs, miscategorizes some POIs (e.g., bus stand tagged `lodging`), and returns `0` ratings |
| **Ola Maps** | Place Details | **LIVE HTTP 200** | `Munnar Town` → `website: None`, `phone: None`, `rating: None` | Upstream sends `"NA"` for missing website/phone and `0` for unrated places (sanitized cleanly) |
| **Ola Maps** | Forward / Reverse Geocoding | **LIVE HTTP 200** | `Nerul Goa` (`15.507854, 73.785795`), `Panaji Goa` (`15.475541, 73.822149`), `Morjim` (`15.629975, 73.733758`), `The LaLiT` (`14.991116, 74.039899`) | — |
| **Ola Maps** | Directions (`driving`) | **LIVE HTTP 200** | `Nerul → Panaji`: `11.61 km`, `17.2 mins` (353 pts); `Morjim → The LaLiT`: `96.54 km`, `96.5 mins` (1,706 pts); `Morjim → Calangute`: `17.18 km`, `25.1 mins` (397 pts) | `cycling` and `two_wheeler` return identical ETA/distance to `driving` upstream |
| **Ola Maps** | Vector Style / Tiles | **LIVE (requires manual browser zoom check)** | Style JSON loads; z14 Munnar tile `planet/14/11699/7730.pbf` omits `pop` on 25 POIs | Client patches nullable numeric expressions on `style.load` via `coalesce` |
| **OpenWeatherMap** | Current + 5-day Forecast | **LIVE HTTP 200** | Munnar `13.26°C`, `is_live_forecast=True`, 5 forecast days | — |
| **Groq LLM** (`openai/gpt-oss-20b`) | Chat Completions | **LIVE HTTP 200** | `LLM_BASE_URL=https://api.groq.com/openai/v1`, key configured | Reasoning model requires sufficient `max_tokens` to emit final content |

---

## 4. Module-by-Module Audit Status

| # | Module | Status | Seeded / Mock Data | Key Findings |
|---|---|---|---|---|
| 1 | **Authentication & User Profiles** | **PASS (Automated)** | None | JWT register/login/refresh/logout, email verification, password reset, and RBAC pass in `pytest`. **Minor:** 1 of 4 users lacks a `UserProfile`/`TravelPreference` row. |
| 2 | **Destinations Catalogue & Images** | **PASS (Automated)** | 25 curated Indian destinations (`curated_seed`, `average_rating=0`, `is_verified_info=False`) | Idempotent `seed_indian_destinations` preserves Munnar. All 25 images replaced with verified HTTP 200 Wikimedia Commons / Wikipedia landmark photos (`onError` SVG fallback included). Slug validation blocks `NA`/`null`/`undefined`/empty. |
| 3 | **Hotels & Restaurants Discovery** | **PASS (Automated)** | DB has `0` hotels, `0` restaurants, `3` Munnar attractions | Updated to combine curated DB entries (Destination mode) with live Ola Maps Nearby Places. Addresses sanitized (`"NA"` → `"Address unavailable"`). No fake prices or booking links. |
| 4 | **Browser Geolocation & Nearby Places** | **PASS (Automated)** | None | Defaults to `My Current Location` using `navigator.geolocation`, reverse-geocodes via `mapsApi.geocodeReverse`, calls `GET /api/v1/maps/nearby/?latitude=...&longitude=...`. Denied/unavailable/timeout shows honest banner with zero Munnar fallback. |
| 5 | **Ola Maps Interactive Maps, Markers & Directions** | **PASS (Automated) / Manual Browser Check Needed** | None | `resolveAccurateCoords()` fixes Goa placeholder-coord collisions. `syncedFilteredMarkers` moves `R`/`C` pins to match resolved route endpoints and fits bounds to endpoints + geometry. Safe `_clean_external_website` / `normalizeExternalWebsite` stops `/destinations/NA` links. |
| 6 | **Trip Creation & Itinerary Management** | **PASS (Automated)** | Rule/catalog-based itinerary generator (not LLM) | Full CRUD, ownership checks, duplication, sharing tokens, and day-regeneration preservation pass in `pytest`. |
| 7 | **AI Travel Assistant & Recommendations** | **PASS (Automated)** | Cold-start mode honest (`0` ratings) | Chatbot security/isolation/error tests all pass (25 tests). Recommendations accurately report `collaborative_active=False` until sufficient platform ratings exist. |
| 8 | **Wishlist & Saved Destinations** | **PASS (Automated)** | None | CRUD, unique constraints, partial PATCH preservation, and user isolation pass in `pytest`. |
| 9 | **Dashboard & Expense Tracking** | **PASS (Automated)** | None | Budget summary, category breakdown, and ownership isolation pass in `pytest`. |
| 10 | **Currency Formatting & Budget Calculations** | **PASS (Automated)** | Legacy profiles #2 & #3 store `USD` | Reusable `formatCurrency()` uses `Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })` (`₹0`, `₹2,500`, `₹12,500`). Non-INR currencies are never silently relabeled. New form defaults updated to `INR`. |

---

## 5. Findings, Risks & Recommended Fixes (Prioritized)

### Critical
*None currently open in automated checks.*

### High
1. **Production Django Security Settings (`dev` currently active)**
   - **Evidence:** `DEBUG=True`, `ALLOWED_HOSTS=['*']`, `DB=sqlite3`, `SECURE_SSL_REDIRECT=False`, `SESSION_COOKIE_SECURE=False`, `CSRF_COOKIE_SECURE=False`.
   - **Fix:** Deploy strictly with `config.settings.prod` backed by MySQL, explicit `ALLOWED_HOSTS`, HTTPS redirect, secure cookies, and `collectstatic`.
2. **Manual Live Browser Verification Still Required**
   - **Evidence:** Chrome DevTools MCP was not attached during this session.
   - **Fix:** Complete the manual browser checklist in Section 7 before sign-off.

### Medium
3. **Ola Maps Upstream Placeholder Coordinates & Data Quality**
   - **Evidence:** `nearbysearch/advanced` returns state-center coords (`15.299300, 74.123900`) for several Goa POIs, miscategorizes some POIs (e.g., bus stand tagged `lodging`), returns `0` ratings for Munnar, and aliases `cycling`/`two_wheeler` ETAs to `driving`.
   - **Fix:** Application already mitigates route/marker collisions via geocoding auto-resolution and suppresses `0` ratings. Consider adding a clear UI disclaimer that Ola Maps data is community/provider-sourced and verify `cycling`/`two_wheeler` notices.
4. **Empty Curated `Hotel` / `Restaurant` Tables & Zero Platform Ratings**
   - **Evidence:** `Hotels=0`, `Restaurants=0`, `Reviews=0`, `Ratings=0`. Only `munnar` has 3 DB attractions.
   - **Fix:** Either keep live Ola Maps as the primary discovery layer (current honest state) or seed verified curated records if offline discovery is required. Collaborative filtering will activate automatically once real user ratings accumulate.
5. **1 User Missing `UserProfile` / `TravelPreference` & 2 Legacy `USD` Dev Profiles**
   - **Evidence:** `Users=4`, `Profiles=3`, `Prefs=3`; Profiles #2 & #3 store `USD`.
   - **Fix:** Ensure the registration signal/backfill creates profiles for any pre-existing user missing one, and let existing users update their preferred currency in Profile Settings without silently mutating historical values.

### Low
6. **Django / DRF Warnings & Vite Large Chunks**
   - **Evidence:** `staticfiles/` directory missing warning, DRF `min_value` Decimal warning, Django 6 `drf_format_suffix` converter warning; `maplibre-gl` (1.01 MB) and `OlaMaps` (774 KB) Vite bundle warnings.
   - **Fix:** Run `collectstatic` in deployment; convert DRF `DecimalField(min_value=...)` literals to `Decimal(...)` when convenient.
7. **Historical `curated_seed` Images Rely on External Wikimedia Commons URLs**
   - **Evidence:** All 25 URLs returned HTTP `200` (`image/jpeg`), not live provider APIs.
   - **Fix:** SVG `onError` fallback handles offline failures cleanly; consider local/CDN mirroring for production reliability and Wikimedia attribution compliance.

---

## 6. Security Audit Summary
- **Passed:** JWT auth, token refresh, rate limiting on maps/chatbot endpoints, strict cross-user ownership checks on trips/expenses/wishlist/conversations, server-side proxying of Ola Maps OAuth credentials and Groq LLM keys, `api_key` redaction in map error logs, safe `normalizeExternalWebsite()` (`target="_blank" rel="noopener noreferrer"`), and `SECRET_KEY` is not using the default `django-insecure` value.
- **Action needed before production:** Switch from `dev` to `prod` settings (HTTPS cookies, explicit `ALLOWED_HOSTS`, MySQL, `DEBUG=False`, `collectstatic`).

---

## 7. Manual Browser Verification Checklist (Pending)
1. **Destinations (`/destinations`):** Confirm 3-column grid, pagination across 25 Indian destinations, filters (`Rajasthan`, `Beaches & Islands`, `max_budget=3000`), and authentic landmark photos (Varanasi, Pune, Srinagar, Hyderabad, Leh, Darjeeling, Munnar).
2. **Hotels & Dining (`/hotels`):**
   - Allow geolocation → verify `Live Places Near <Your City>`, no `"NA"` addresses, and **View on Interactive Map** opens the inline map centered on your GPS coordinates.
   - Deny geolocation → verify `Current Location Unavailable` banner with no Munnar fallback.
   - Switch to **Search a Destination** → select **Munnar** → verify map deep-link `/destinations/munnar?tab=map&category=...&place=...`.
3. **Munnar Map (`/destinations/munnar?tab=map`):**
   - Zoom **12 → 13 → 14** and confirm zero `Expected value to be of type number, but found null instead.` errors in Console.
   - Open **Munnar Town** place details → confirm **`Website unavailable`** (no `/destinations/NA` link).
4. **Goa Map (`/destinations/goa?tab=map`):**
   - Route **Nerul Goa → Panaji** (`Driving`) → confirm `11.61 km / 17.2 mins` and that **R** and **C** pins sit at the two ends of the route in northern Goa (inspect `data-lat` / `data-lng`).
   - Route **Morjim → The Lalit Golf And Spa Resort** (`Driving`) → confirm `~96.54 km / ~96.5 mins` (no false same-location error).
5. **Dashboard (`/dashboard`):** Confirm **`₹0`** formatting for zero Planned Budgets / Actual Logged Spend and **`₹3,500 / day`** formatting on destination cards.
## 8. Pre-AWS Database Cleanup Applied & Verified (2026-12-20)

- **SQLite Backup Created:** `backend/db.sqlite3.backup_20261220_cleanup` (745,472 bytes) prior to running migrations.
- **Schema Migration:** `apps/destinations/migrations/0002_alter_attraction_currency_alter_destination_currency_and_more.py` — updated `default="INR"` on `Destination.currency`, `Attraction.currency`, `Hotel.currency`, and `Restaurant.currency`.
- **Reversible Data Migration:** `apps/destinations/migrations/0003_munnar_inr_and_category_cleanup.py` (`RunPython` with explicit reverse function).

### Verified Post-Migration Database Records
| Entity / Record | Before | After (Verified) |
|---|---|---|
| `Attraction` #1 — `Munnar Tea Museum` | `149.81 USD` | **`149.81 INR`** (cost preserved) |
| `Attraction` #2 — `Eravikulam National Park` | `0.00 USD` | **`0.00 INR`** (cost preserved) |
| `Attraction` #3 — `Mattupetty Dam` | `0.00 INR` | **`0.00 INR`** (unchanged) |
| `Destination` `munnar` categories | `Nature` (`id=1`) | **`Nature & Wildlife` (`id=6`)** |
| Legacy `Nature` (`id=1`, `slug=nature`) | `1` destination | **Retained safely (`0` destinations; NOT deleted)** |
| `Nature & Wildlife` (`id=6`) | `14` destinations | **`15` destinations** |
| Model `currency` defaults | `USD` (all 4) | **`INR`** (`Destination`, `Attraction`, `Hotel`, `Restaurant`) |
| Unrelated totals | `25` dest / `7` cats | **`25` dest / `7` cats** (unchanged) |

### Post-Cleanup Regression Results
- **Django `manage.py check`:** **PASS** (`0 issues`)
- **Migrations (`makemigrations --check --dry-run`):** **PASS** (`No changes detected`)
- **Backend `pytest`:** **PASS** (`53 passed, 0 failed`, 64 warnings, 25.16s)
- **Frontend `tsc --noEmit`:** **PASS** (`0 errors`)
- **Frontend `vitest` (`npm test -- --run`):** **PASS** (`26 passed, 0 failed`, 14.68s)
- **Frontend production build (`npm run build`):** **PASS** (19.96s)

---

## 9. Remaining Pre-AWS Blockers & Deployment Checklist

### Blockers Before Production Cutover
1. **Authenticated Live Browser QA (`BLOCKED`):** Requires authorized test credentials to verify valid login/logout, Dashboard, Recommendations, Trips, Wishlist, Groq AI Assistant, Review submission, and authenticated Goa Ola Maps directions (`POST /api/v1/maps/directions/`).
2. **Production Settings Hardening:** Currently running `config.settings.dev` locally (`DEBUG=True`, `ALLOWED_HOSTS=['*']`, SQLite, insecure cookies).
3. **Legacy `Nature` (`id=1`) Category Removal (Optional):** Safely retained with `0` destinations until final deletion is explicitly approved.

### AWS Deployment Checklist
- [ ] Provision **RDS MySQL** (or Aurora MySQL) and configure `DB_*` env vars with automated backups.
- [ ] Provision **ElastiCache Redis** (or configure persistent cache) for Ola Maps, OpenWeatherMap, and rate-limiting caches.
- [ ] Set **`DJANGO_SETTINGS_MODULE=config.settings.prod`** with strong `DJANGO_SECRET_KEY`, explicit `ALLOWED_HOSTS`, and exact `CORS_ALLOWED_ORIGINS`.
- [ ] Store secrets (`DJANGO_SECRET_KEY`, `OLA_CLIENT_ID`, `OLA_CLIENT_SECRET`, `OPENWEATHER_API_KEY`, `LLM_API_KEY`) in **AWS Secrets Manager / SSM Parameter Store**.
- [ ] Run `python manage.py migrate` and `python manage.py collectstatic --noinput` (served via WhiteNoise or S3/CloudFront).
- [ ] Build frontend (`npm run build`) with `VITE_API_BASE_URL` pointing to the HTTPS API domain and host on **S3 + CloudFront** (or Nginx).
- [ ] Configure **HTTPS / TLS** via ACM + ALB (`SECURE_SSL_REDIRECT=True`, `SESSION_COOKIE_SECURE=True`, `CSRF_COOKIE_SECURE=True`).
- [ ] Update **Ola Maps Allowed Domains** to include the production CloudFront/custom domain.
- [ ] Configure CloudWatch logs, health-check target (`/api/health/`), and basic uptime/5xx alarms.
- [ ] Run one complete **authenticated smoke test** on staging before switching DNS.
