# Phase 1 — Complete Backend API Testing Report

**Date:** 2026-12-14  
**Environment:** Python `3.10.0`, Django `5.1.4`, DRF `3.15.2`, SimpleJWT `5.4.0`  
**Active Local Database:** SQLite (`backend/travel_planner` preserved intact with `2` Users, `1` Destination, `3` Attractions, `1` Trip, `1` Wishlist item). All automated tests ran against an isolated ephemeral test database (`config.settings.test`).

---

## 1. Complete Backend API Inventory

| # | Module | HTTP Method | Endpoint | Auth | Request Body / Params | Response Structure | Expected Status | DB Model(s) |
|---|---|---|---|---|---|---|---|---|
| 1 | Health | GET | `/api/health/` | Public | — | `{status, database, cache}` | 200 / 503 | — |
| 2 | Docs | GET | `/api/v1/schema/`, `/api/v1/docs/`, `/api/v1/redoc/` | Public | — | OpenAPI 3 schema / HTML UI | 200 | — |
| 3 | Accounts | POST | `/api/v1/auth/register/` | Public | `{email, username, password, confirm_password, full_name?}` | `{user, access, refresh, verification_email_dispatched}` | 201 / 400 | `User`, `UserProfile`, `TravelPreference` |
| 4 | Accounts | POST | `/api/v1/auth/login/` | Public | `{email, password}` | `{access, refresh, user}` | 200 / 401 | `User` |
| 5 | Accounts | POST | `/api/v1/auth/refresh/` | Public | `{refresh}` | `{access, refresh}` | 200 / 401 | `OutstandingToken`, `BlacklistedToken` |
| 6 | Accounts | POST | `/api/v1/auth/logout/` | Bearer | `{refresh}` | `{detail}` | 200 / 400 | `BlacklistedToken` |
| 7 | Accounts | GET, PATCH | `/api/v1/auth/me/` | Bearer | `{first_name, last_name, username}` | `UserSummarySerializer` | 200 / 400 | `User` |
| 8 | Accounts | POST | `/api/v1/auth/change-password/` | Bearer | `{current_password, new_password}` | `{detail}` | 200 / 400 | `User` |
| 9 | Accounts | POST | `/api/v1/auth/verify-email/` | Public | `{token}` (UUID) | `{detail}` | 200 / 400 | `User` |
| 10 | Accounts | POST | `/api/v1/auth/resend-verification/` | Bearer | — | `{detail}` | 200 | `User` |
| 11 | Accounts | POST | `/api/v1/auth/password-reset/` | Public | `{email}` | `{detail}` | 200 | `User` |
| 12 | Accounts | POST | `/api/v1/auth/password-reset/confirm/` | Public | `{uid, token, new_password}` | `{detail}` | 200 / 400 | `User` |
| 13 | Profiles | GET, PATCH | `/api/v1/profiles/me/` | Bearer | `{full_name, phone, country, bio, preferred_currency, avatar_url}` | `UserProfileSerializer` | 200 / 400 | `UserProfile` |
| 14 | Profiles | GET, PUT, PATCH | `/api/v1/profiles/preferences/` | Bearer | `{preferred_destinations, travel_interests, *_score, budget_min, budget_max, currency, ...}` | `TravelPreferenceSerializer` | 200 / 400 | `TravelPreference` |
| 15 | Profiles | POST | `/api/v1/profiles/onboarding/` | Bearer | Preference fields + `{preferred_currency?, country?, full_name?}` | `{profile, preferences}` | 200 / 400 | `UserProfile`, `TravelPreference` |
| 16 | Destinations | GET | `/api/v1/destinations/categories/` | Public | — | `[{id, name, slug, description, icon_name}]` | 200 | `DestinationCategory` |
| 17 | Destinations | GET, POST | `/api/v1/destinations/catalog/` | Public GET / Staff POST | Filters: `search, location, category, min_budget, max_budget, min_popularity, interest, featured, ordering` | Paginated `DestinationListSerializer` | 200 / 201 / 403 | `Destination` |
| 18 | Destinations | GET, PUT, PATCH, DELETE | `/api/v1/destinations/catalog/{slug}/` | Public GET / Staff write | `DestinationWriteSerializer` | `DestinationDetailSerializer` | 200 / 204 / 404 | `Destination`, `Attraction`, `Hotel`, `Restaurant` |
| 19 | Destinations | GET | `/api/v1/destinations/attractions/`, `/attractions/{id}/` | Public | Filters: `destination, location, category, min_rating, search` | Paginated `AttractionSerializer` | 200 / 404 | `Attraction` |
| 20 | Destinations | GET | `/api/v1/destinations/hotels/`, `/hotels/{id}/` | Public | Filters: `destination, location, category, max_price, min_rating, search` | Paginated `HotelSerializer` | 200 / 404 | `Hotel` |
| 21 | Destinations | GET | `/api/v1/destinations/restaurants/`, `/restaurants/{id}/` | Public | Filters: `destination, location, cuisine, price_level, min_rating, search` | Paginated `RestaurantSerializer` | 200 / 404 | `Restaurant` |
| 22 | Recommendations | GET | `/api/v1/recommendations/me/` | Bearer | `?limit=8` | `{algorithm_version, collaborative_active, mode_reason, weights, results}` | 200 / 400 | `RecommendationLog`, `Destination`, `DestinationRating`, `TravelPreference` |
| 23 | Recommendations | GET | `/api/v1/recommendations/preview/` | Public | `?interests=&max_budget=&limit=` | `{mode, results}` | 200 / 400 | `Destination` |
| 24 | Recommendations | GET | `/api/v1/recommendations/evaluate/` | Staff | `?k=5` | `{status, k, evaluated_users, precision_at_k, recall_at_k, ndcg_at_k}` | 200 / 403 | `DestinationRating`, `Destination` |
| 25 | Trips | GET, POST | `/api/v1/trips/` | Bearer | `TripSerializer` + `auto_generate_itinerary?` | Paginated `TripSerializer` | 200 / 201 / 400 | `Trip`, `TripTraveler` |
| 26 | Trips | GET, PUT, PATCH, DELETE | `/api/v1/trips/{id}/` | Owner/Staff | `TripSerializer` | `TripSerializer` | 200 / 204 / 404 | `Trip`, `TripTraveler` |
| 27 | Trips | POST | `/api/v1/trips/{id}/duplicate/` | Owner/Staff | — | `TripSerializer` | 201 / 404 | `Trip`, `TripTraveler` |
| 28 | Trips | POST | `/api/v1/trips/{id}/toggle-share/` | Owner/Staff | `{is_shared?, regenerate_token?}` | `{id, is_shared, share_token}` | 200 / 404 | `Trip` |
| 29 | Trips | GET | `/api/v1/trips/shared/{share_token}/` | Public | — | `SharedTripPublicSerializer` | 200 / 404 | `Trip`, `Itinerary` |
| 30 | Itinerary | GET, POST | `/api/v1/itineraries/trip/{trip_id}/` | Owner/Staff | — | `ItinerarySerializer` | 200 / 201 / 403 / 404 | `Itinerary`, `ItineraryDay`, `ItineraryActivity` |
| 31 | Itinerary | POST | `/api/v1/itineraries/trip/{trip_id}/days/{day_number}/regenerate/` | Owner/Staff | — | `ItineraryDaySerializer` | 200 / 400 / 403 / 404 | `ItineraryDay`, `ItineraryActivity` |
| 32 | Itinerary | GET, POST, PUT, PATCH, DELETE | `/api/v1/itineraries/activities/`, `/activities/{id}/` | Owner/Staff | `ItineraryActivitySerializer` | `ItineraryActivitySerializer` | 200 / 201 / 204 / 400 | `ItineraryActivity` |
| 33 | Itinerary | POST | `/api/v1/itineraries/activities/reorder/` | Owner/Staff | `{day_id, activity_ids}` | `ItineraryDaySerializer` | 200 / 400 / 403 / 404 | `ItineraryActivity` |
| 34 | Budgets | GET | `/api/v1/budgets/summary/{trip_id}/` | Owner/Staff | — | `{total_estimated_budget, total_spent, remaining_amount, cost_per_person, category_breakdown, alerts}` | 200 / 403 / 404 | `Expense`, `Trip`, `ItineraryActivity` |
| 35 | Budgets | GET, POST, PUT, PATCH, DELETE | `/api/v1/budgets/expenses/`, `/expenses/{id}/` | Owner/Staff | `ExpenseSerializer` | `ExpenseSerializer` | 200 / 201 / 204 / 400 | `Expense` |
| 36 | Weather | GET | `/api/v1/weather/destination/{slug}/` | Public | `?start_date=&end_date=` | `{available, source, is_live_forecast, current, forecast}` | 200 / 404 | `Destination` |
| 37 | Maps | GET | `/api/v1/maps/config/` | Public | — | `{google_maps_js_configured, google_maps_js_key, google_places_configured, setup_note}` | 200 | — |
| 38 | Maps | GET | `/api/v1/maps/destination/{slug}/markers/` | Public | — | `{destination, markers}` | 200 / 404 | `Destination`, `Attraction`, `Hotel`, `Restaurant` |
| 39 | Maps | GET | `/api/v1/maps/destination/{slug}/places/` | Public | `?type=tourist_attraction\|lodging\|restaurant` | `{available, source, results}` | 200 / 404 | `Destination` |
| 40 | Maps | GET | `/api/v1/maps/trip/{trip_id}/route/` | Owner/Staff | — | `{trip_id, destination, waypoints, catalog_markers}` | 200 / 403 / 404 | `Trip`, `ItineraryActivity` |
| 41 | Reviews | POST | `/api/v1/reviews/rate/` | Bearer | `{destination, score}` | `DestinationRatingSerializer` | 200 / 201 / 400 | `DestinationRating`, `Destination` |
| 42 | Reviews | GET, POST, PUT, PATCH, DELETE | `/api/v1/reviews/items/`, `/items/{id}/` | Public GET / Owner write | `DestinationReviewSerializer` | `DestinationReviewSerializer` | 200 / 201 / 204 / 400 | `DestinationReview`, `DestinationRating` |
| 43 | Wishlist | GET, POST, PUT, PATCH, DELETE | `/api/v1/wishlist/items/`, `/items/{id}/` | Owner/Staff | `{item_type, destination\|attraction\|hotel, notes}` | `WishlistSerializer` | 200 / 201 / 204 / 400 | `Wishlist` |
| 44 | Wishlist | GET, POST, PUT, PATCH, DELETE | `/api/v1/wishlist/saved-trips/`, `/saved-trips/{id}/` | Owner/Staff | `{trip, folder_name, notes}` | `SavedTripSerializer` | 200 / 201 / 204 / 400 | `SavedTrip` |
| 45 | Chatbot | GET | `/api/v1/chatbot/status/` | Bearer | — | `{configured, message}` | 200 | — |
| 46 | Chatbot | GET, POST, PUT, PATCH, DELETE | `/api/v1/chatbot/conversations/`, `/conversations/{id}/` | Owner/Staff | `{trip?, title?}` | `ChatConversationSerializer` | 200 / 201 / 204 / 400 | `ChatConversation`, `ChatMessage` |
| 47 | Chatbot | POST | `/api/v1/chatbot/conversations/{id}/messages/`, `/retry/` | Owner/Staff | `{content}` | `{configured, user_message, assistant_message}` | 201 / 502 / 503 | `ChatMessage` |
| 48 | Analytics | GET | `/api/v1/analytics/dashboard/` | Bearer | — | `{stats, upcoming_trips, recent_trips, saved_destinations, recommended, recent_activities}` | 200 | `Trip`, `Expense`, `Wishlist`, `DestinationReview` |
| 49 | Analytics | GET | `/api/v1/analytics/admin/overview/` | Staff | — | `{kpis, popular_destinations, recommendation_analytics, recent_activity}` | 200 / 403 | Multiple |
| 50 | Analytics | GET, PATCH | `/api/v1/analytics/admin/users/`, `/users/{id}/` | Staff | `{is_active?, is_staff?}` | User admin list / updated status | 200 / 403 / 404 | `User` |
| 51 | Analytics | GET, PATCH, DELETE | `/api/v1/analytics/admin/reviews/`, `/reviews/{id}/` | Staff | `{is_approved?, is_flagged?}` | `DestinationReviewSerializer` | 200 / 204 / 403 / 404 | `DestinationReview` |

---

## 2. Phase 1 Test Execution Summary

| Test Suite | Total | Passed | Failed | Blocked | Notes |
|---|---|---|---|---|---|
| Baseline Backend Suite (`test_auth.py`, `test_recommendations.py`, `test_trips_itinerary_budget.py`, `test_integrations_wishlist_reviews_admin.py`, `test_e2e_workflow.py`) | 7 | 6 | 1 | 0 | `test_wishlist_reviews_admin_rbac_and_integrations` failed at line 50 because `config/settings/test.py` inherited `OPENWEATHER_API_KEY` from `backend/.env` |
| Phase 1 Audit Suite (`test_phase1_api_audit.py`) | 6 | 1 | 5 | 0 | Negative/edge-case tests exposed 9 real backend defects |
| **Combined Phase 1 Total** | **13** | **7** | **6** | **0** | **53.8% pass rate pre-fix** |

### Live Integration Probe Evidence
- **Weather (`backend/apps/weather/services.py`):** Source inspection confirmed **OpenWeatherMap** (`api.openweathermap.org/data/2.5/weather` & `/forecast`) is implemented (not Open-Meteo). Probing live `Destination` (`munnar`, `10.0889, 77.0595`) with configured `OPENWEATHER_API_KEY` returned HTTP `200` (`available=True`, `temp_c=17.46`, `humidity=90`, `forecast_len=5`).
- **Maps / Places / Chatbot:** `GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_JS_KEY`, `GOOGLE_PLACES_API_KEY`, and `LLM_API_KEY` are unset in `backend/.env`; endpoints return honest unavailable/setup messages (`available=False`, `configured=False`). Trip route endpoint returns catalog itinerary waypoints (`latitude`/`longitude`), not turn-by-turn road navigation.
- **Recommendations:** With `0` ratings in `backend/travel_planner`, `collaborative_active` is `False` (uses content + popularity fallback). In seeded test runs (`>= 5` total ratings & peer overlap), collaborative filtering activates (`collaborative_active=True`).
- **Itinerary Generator:** Verified rule-based/catalog-based (`ItineraryGeneratorService` in `apps/itinerary/services.py`), not LLM-backed.

---

## 3. Defects Discovered During Phase 1

1. **DEFECT-01 (`apps/profiles/views.py` — `OnboardingCompleteView`):** Directly assigned `request.data["preferred_currency"]` to `profile.preferred_currency` without serializer validation. Sending `"INVALID_CURR"` returned `200 OK` instead of `400 Bad Request` (would raise `DataError` in strict MySQL).
2. **DEFECT-02 (`apps/recommendations/views.py` & `services.py`):** Non-integer `limit`/`k` or non-float `max_budget` query params raised uncaught `ValueError` → HTTP `500`. Stop-word-only `interests` queries also risk `TfidfVectorizer` empty-vocabulary errors.
3. **DEFECT-03 (`apps/itinerary/views.py` — `ItineraryActivityViewSet`):**
   - `POST /api/v1/itineraries/activities/reorder/` with `"day_id": "abc"` raised `ValueError` → HTTP `500` instead of `400`.
   - `perform_update` lacked an ownership check on `day`, allowing an authenticated user to move an activity onto another user's trip day via `PATCH`.
4. **DEFECT-04 (`apps/budgets/views.py` — `ExpenseViewSet.perform_update`):** `PATCH /api/v1/budgets/expenses/{id}/` with another user's `trip` ID returned `200 OK` — missing ownership check on update.
5. **DEFECT-05 (`apps/reviews/views.py` — `DestinationReviewViewSet.perform_update`):** Updating a review's `score` updated `DestinationRating` in DB, **but returned stale `rating_score`** in the `PATCH`/`PUT` response (`5` instead of `4`) due to cached FK instance. Also lacks conflict handling if `destination` is changed on update.
6. **DEFECT-06 (`apps/weather/services.py` — `get_destination_weather`):** Forecast aggregator condition `if "12:00:00" in dt_txt or len(seen_dates) < 5:` selected the midnight `00:00:00` snapshot (`14.0°C`) instead of the midday `12:00:00` snapshot (`24.0°C`). Missing coordinate bounds validation.
7. **DEFECT-07 (`apps/wishlist/views.py`):**
   - `PUT /api/v1/wishlist/items/{id}/` updating to an already-wishlisted destination raised unhandled `IntegrityError` → HTTP `500`.
   - `SavedTripViewSet.perform_update` lacked ownership check when changing `trip`, returning `200 OK` on cross-user private trip assignment.
8. **DEFECT-08 (`apps/analytics/views.py` & `apps/trips/views.py`):** Python `bool("false")` evaluated to `True` in `AdminUserUpdateView.patch` (confirmed: `ADMIN_STRING_FALSE_IS_ACTIVE: True`), `AdminReviewModerationDetailView.patch`, and `TripViewSet.toggle_share`. `UserDashboardSummaryView` also summed `Expense.amount` across mixed currencies without conversion.
9. **DEFECT-09 (`config/settings/test.py`):** Test settings inherited `OPENWEATHER_API_KEY` from `base.py`/`.env`, causing `test_wishlist_reviews_admin_rbac_and_integrations` to hit live OpenWeatherMap instead of testing the unconfigured state deterministically.
