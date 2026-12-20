# Implementation Plan — AI-Based Smart Travel Planning and Personalized Recommendation System

## 1. Phase 1 Audit Summary
- **Workspace state:** Clean directory (`c:\Users\Karth\OneDrive\Desktop\Travel_Planner`).
- **Runtime environment verified:**
  - Python `3.10.0` (`pip 25.3`)
  - Node.js `v24.11.1` (`npm 11.6.2`)
  - Git `2.52.0.windows.1`
  - MySQL Server `8.0` running as Windows service `MySQL80` (`mysql.exe` / `mysqld.exe` available)
  - `redis-server` and `docker` are not installed locally in PATH; therefore:
    - Redis + Celery will be fully configured for production and Docker Compose (`docker-compose.yml`), with clean local fallback (`LocMemCache` + `CELERY_TASK_ALWAYS_EAGER=True` when `REDIS_URL` is unset).
    - External APIs (`OPENWEATHER_API_KEY`, `OLA_MAPS_API_KEY`, `LLM_API_KEY`) will implement full server-side integrations with environment configuration, bounded timeouts/retries, caching, monthly usage soft-limits, and honest unavailable states when keys are omitted.

## 2. Architecture & Trade-Off Decisions
1. **MySQL Driver (`PyMySQL` vs `mysqlclient`):**
   - `mysqlclient` requires C compiler headers if a prebuilt wheel fails to match; `PyMySQL` is pure Python and works reliably with Django ORM on Windows and Linux containers (`pymysql.install_as_MySQLdb()`), or `mysqlclient` if wheel installs cleanly. We will configure `PyMySQL` fallback cleanly in `config/__init__.py` and include `mysqlclient` / `PyMySQL` in `requirements.txt` for zero-friction MySQL 8.0 connectivity.
2. **Authentication & Token Security:**
   - Custom `accounts.User` (email login + username, `is_email_verified`, `is_staff`) with DRF + SimpleJWT (`ACCESS_TOKEN_LIFETIME=30m`, `REFRESH_TOKEN_LIFETIME=7d`, `ROTATE_REFRESH_TOKENS=True`, `BLACKLIST_AFTER_ROTATION=True`).
   - Passwords hashed with Django PBKDF2/Argon2 hashers.
   - Rate limiting via DRF `AnonRateThrottle` / `UserRateThrottle` and scoped throttles on auth/chatbot/recommendation endpoints.
3. **Hybrid Recommendation Engine Transparency:**
   - **Content-Based Filtering:** Scikit-learn `TfidfVectorizer` over destination descriptions/categories/tips + normalized numeric feature vectors (budget compatibility, interest scores for adventure, nature, history, beaches, culture, food, shopping, pace, travel type) using cosine similarity.
   - **Collaborative Filtering:** User-destination rating matrix using `DestinationRating` with item-based / user-based cosine similarity (`scikit-learn`). Enforces minimum rating overlap threshold (e.g., `>= 5` total ratings and `>= 2` shared/user ratings); when insufficient data exists, `collaborative_active=False` is explicitly returned and cold-start popularity + content-based scoring is used without falsely claiming CF was active.
   - **Configurable Hybrid Formula:** `Hybrid Score = (W_CONTENT * ContentScore) + (W_COLLAB * CollabScore)` (default `0.65` / `0.35`, configurable via Django settings/env).
   - **Offline Metrics:** Admin analytics service computes `Precision@K`, `Recall@K`, and `NDCG@K` on held-out/verified rating interactions when sufficient ratings exist.
4. **External API Key Isolation:**
   - All third-party external API calls (`OpenWeatherMap`, `Ola Maps REST APIs`, `LLM`) execute strictly on the Django backend.
   - Frontend uses `VITE_OLA_MAPS_API_KEY` solely for client-side Ola Maps Web SDK rendering; when absent, the UI displays an explicit setup notice while keeping database catalog markers inspectable.
5. **Currency Integrity:**
   - Every budget, expense, and destination estimate carries an explicit ISO currency code (`USD`, `EUR`, `INR`, etc.). Totals and alerts validate currency consistency or convert using explicit configured rates rather than blindly summing mismatched currencies.

## 3. Modular Backend Layout (`backend/`)
- `config/` — Django settings (`base.py`, `dev.py`, `prod.py`, `test.py`), `urls.py`, `celery.py`, `wsgi.py`, `asgi.py`
- `common/` — custom exception handler, permissions (`IsOwnerOrAdmin`, `IsAdminStaff`), pagination, throttling, health checks
- `apps/accounts/` — `User`, auth (register, login, logout/blacklist, refresh, email verification, password reset, profile)
- `apps/profiles/` — `UserProfile`, `TravelPreference`, onboarding endpoint
- `apps/destinations/` — `DestinationCategory`, `Destination`, `Attraction`, `Hotel`, `Restaurant`, discovery filters, management command `seed_travel_data`
- `apps/recommendations/` — `RecommendationLog`, Content-Based + Collaborative + Hybrid engine, offline evaluator (`Precision@K`, `Recall@K`, `NDCG@K`)
- `apps/trips/` — `Trip`, `TripTraveler`, CRUD, duplicate, controlled sharing links
- `apps/itinerary/` — `Itinerary`, `ItineraryDay`, `ItineraryActivity`, day-by-day generator, day regeneration, activity reordering/editing
- `apps/budgets/` — `Expense`, category summary, per-person breakdown, alerts
- `apps/weather/` — OpenWeatherMap integration with caching, retries, forecast vs unavailable distinction
- `apps/maps/` — Ola Maps Web config, Places/Geocoding/Directions proxy, monthly usage tracking, and trip route metadata
- `apps/chatbot/` — `ChatConversation`, `ChatMessage`, LLM integration with trip context grounding
- `apps/reviews/` — `DestinationRating`, `DestinationReview`, moderation, updates destination aggregate ratings
- `apps/wishlist/` — `Wishlist`, `SavedTrip`
- `apps/analytics/` — Staff-only admin KPIs, user/destination/review management, recommendation analytics

## 4. Modular Frontend Layout (`frontend/`)
- Vite + React + TypeScript + Tailwind CSS
- `src/api/` — Axios instance with JWT attach, automatic 401 refresh interceptor, error normalization
- `src/context/` — `AuthContext`, `ToastContext`, `ThemeContext`
- `src/components/common/` — Button, Card, Badge, Modal/ConfirmDialog, Skeleton, EmptyState, ErrorState, Toast, Pagination
- `src/components/layout/` — Navbar, Sidebar/AppShell, Footer, ProtectedRoute, AdminRoute
- `src/components/destinations/`, `recommendations/`, `trips/`, `itinerary/`, `budget/`, `chatbot/`, `maps/`
- `src/pages/`:
  - Public: `LandingPage`, `LoginPage`, `RegisterPage`, `VerifyEmailPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `DestinationsPage`, `DestinationDetailPage`, `HotelsRestaurantsPage`, `SharedTripPage`
  - Authenticated: `OnboardingPage`, `DashboardPage`, `RecommendationsPage`, `TripsPage`, `TripDetailPage` (Planner + Itinerary + Budget + Weather + Map tabs), `WishlistPage`, `AssistantPage`, `ProfilePreferencesPage`
  - Staff Admin: `AdminDashboardPage`

## 5. Execution Phases
1. **Phase 1:** Audit & Planning (`IMPLEMENTATION_PLAN.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`)
2. **Phase 2:** Backend Foundation (Django project, MySQL setup, 21 models, migrations, auth, seed data, core tests)
3. **Phase 3:** AI Recommendation Engine, Trips, Itinerary, Budgets, Reviews, Wishlist + Backend API Tests
4. **Phase 4:** External Integrations (Weather, Maps/Places, Chatbot) + Admin Analytics
5. **Phase 5:** Frontend Foundation & All Modules (Landing, Auth, Onboarding, Discovery, Recommendations, Trip/Itinerary/Budget/Weather/Map, Discovery Hotels/Restaurants, Chatbot, Wishlist, Dashboards)
6. **Phase 6:** Verification & QA (Pytest/DRF suite, Vitest frontend tests, Playwright/E2E or live full-stack API+UI verification, security & performance checks)
7. **Phase 7:** Docker, Deployment Config & Complete Documentation (`README.md` + all 10 docs)
