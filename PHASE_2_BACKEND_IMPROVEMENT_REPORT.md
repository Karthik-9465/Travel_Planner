# Phase 2 — Backend Improvement Report

**Date:** 2026-12-14  
**Scope:** Remediation of all 9 defects discovered in Phase 1, validation hardening, object-level ownership enforcement, query optimization, external service review, and full regression verification.

---

## 1. Bugs Discovered & Fixed

| ID | Root Cause | Affected File(s) | Fix Applied | Regression Test |
|---|---|---|---|---|
| DEFECT-01 | `OnboardingCompleteView` assigned `preferred_currency` directly on `UserProfile` bypassing serializer length/format checks | `backend/apps/profiles/serializers.py`, `backend/apps/profiles/views.py` | Added `validate_preferred_currency` (3-letter ISO check), routed profile updates through `UserProfileSerializer`, wrapped onboarding in `@transaction.atomic` | `test_phase1_step3_profile_and_onboarding` (`400` on invalid currency) |
| DEFECT-02 | `int()`/`float()` cast on raw query parameters (`limit`, `max_budget`, `k`) raised `ValueError` (HTTP `500`); stop-word-only queries could raise `TfidfVectorizer` `ValueError` | `backend/apps/recommendations/views.py`, `backend/apps/recommendations/services.py` | Added `_parse_int_param` and float validation raising DRF `ValidationError` (`400`); added `try/except ValueError` fallback around `TfidfVectorizer.fit_transform` | `test_phase1_step4_destinations_and_step5_recommendations` |
| DEFECT-03 | `reorder` passed raw `day_id`/`activity_ids` into `get_object_or_404` causing `ValueError` (`500`); `perform_update` lacked ownership check when reassigning `day` | `backend/apps/itinerary/views.py` | Validated `day_id` (int) and `activity_ids` (list of ints) returning `400`, wrapped reorder in `transaction.atomic()`, added `perform_update` ownership guard | `test_phase1_step6_trips_and_step7_itinerary_preservation` |
| DEFECT-04 | `ExpenseViewSet.perform_update` lacked an ownership check when reassigning `trip` in `PATCH`/`PUT` | `backend/apps/budgets/views.py` | Added `perform_update` checking `trip.user_id == request.user.id or request.user.is_staff` | `test_phase1_step8_budget_step9_weather_step10_maps` |
| DEFECT-05 | `DestinationReviewViewSet.perform_update` updated `DestinationRating` after `serializer.save()` without `instance.refresh_from_db()`, returning stale `rating_score`; lacked destination-conflict guard | `backend/apps/reviews/views.py` | Added duplicate destination conflict check (`400`), wrapped update/destroy in `@transaction.atomic`, called `instance.refresh_from_db()` | `test_phase1_step11_reviews_step12_wishlist_step13_chatbot_step14_analytics` |
| DEFECT-06 | `WeatherService` picked midnight `00:00:00` forecast snapshots instead of `12:00:00` when `len(seen_dates) < 5`; lacked coordinate bounds validation | `backend/apps/weather/services.py` | Added `-90 <= lat <= 90` and `-180 <= lon <= 180` validation and `by_date` dict preferring `12:00:00` snapshots per date | `test_phase1_step8_budget_step9_weather_step10_maps` |
| DEFECT-07 | `WishlistViewSet` `PUT` collision raised `IntegrityError` (`500`); `SavedTripViewSet` lacked `perform_update` ownership/duplicate checks and ignored updated metadata on duplicate `POST` | `backend/apps/wishlist/views.py` | Added duplicate checks (`400`) on `perform_update`, ownership check (`403`) on `SavedTripViewSet.perform_update`, and metadata refresh on `SavedTrip` re-save | `test_phase1_step11_reviews_step12_wishlist_step13_chatbot_step14_analytics` |
| DEFECT-08 | `bool("false")` evaluated to `True` in admin user/review toggles and trip `toggle_share`; `UserDashboardSummaryView` summed `Expense.amount` across currencies | `backend/apps/analytics/views.py`, `backend/apps/trips/views.py` | Switched boolean parsing to `serializers.BooleanField().to_internal_value(...)`; normalized trip budgets and expenses to `preferred_currency` using `convert_currency` | `test_phase1_step11_reviews_step12_wishlist_step13_chatbot_step14_analytics` |
| DEFECT-09 | `config/settings/test.py` inherited `OPENWEATHER_API_KEY` from `.env`, making weather tests non-deterministic | `backend/config/settings/test.py` | Explicitly cleared external API keys and set isolated `LocMemCache` in `test.py` | `test_wishlist_reviews_admin_rbac_and_integrations` |

---

## 2. Security, Validation, Database & Performance Findings
- **Security:** Fixed two cross-user object-reassignment gaps (`ExpenseViewSet.perform_update` and `SavedTripViewSet.perform_update` / `ItineraryActivityViewSet.perform_update`). JWT rotation + blacklisting, `IsAdminStaff` guards, rate throttling, and secret isolation remain verified.
- **Database Integrity:** Added `@transaction.atomic` on `OnboardingCompleteView.post`, `TripViewSet.perform_create`, `DestinationReviewViewSet.perform_update`/`perform_destroy`, and `ItineraryActivityViewSet.reorder`. Preserved all existing tables, migrations, and `backend/travel_planner` records (`2` Users, `1` Destination, `3` Attractions, `1` Trip, `1` Wishlist item).
- **Performance:** Updated `DestinationFilter.filter_interest` (`backend/apps/destinations/filters.py`) to fetch only `id` and `interests_tags` (`queryset.only("id", "interests_tags")`) instead of full row columns during tag scanning. Verified existing `select_related` / `prefetch_related` usage across `trips`, `itinerary`, `reviews`, and `wishlist`.
- **Architecture Accuracy:**
  - **Recommendations:** Content-based (TF-IDF + 7D cosine + budget fit) + user-based collaborative filtering (`DestinationRating`). Cold-start fallback activates transparently when ratings are sparse (`collaborative_active=False`).
  - **Itinerary Generation:** Verified rule-based / catalog-based (`ItineraryGeneratorService`); regenerating one day deletes only that day's activities and preserves all other days.
  - **External Services:** OpenWeatherMap is implemented and live-verified when `OPENWEATHER_API_KEY` is present; Google Maps/Places and LLM Assistant remain unconfigured (`GOOGLE_MAPS_JS_KEY`, `GOOGLE_PLACES_API_KEY`, `LLM_API_KEY` unset) and return honest unavailable responses.

---

## 3. Verification Results (Post-Fix)
- `python manage.py check`: **Passed** (`0 issues`)
- `python manage.py makemigrations --check --dry-run`: **Passed** (`No changes detected`)
- `pip check`: **Passed** (`No broken requirements found`)
- `pytest` (all 6 test modules, 13 tests): **13 / 13 Passed (100%)** in `18.14s`

## 4. Remaining Limitations
- Local environment runs SQLite (`backend/travel_planner`) and `LocMemCache`; MySQL 8.0 and Redis require provisioning target credentials / Docker services.
- `DestinationFilter.filter_interest` still iterates `(id, interests_tags)` in Python to stay compatible across SQLite and MySQL JSON storage; for large catalogs (>10k rows), a normalized tag M2M table should replace JSON scanning.
- Minor test warnings remain (`staticfiles/` directory absent in dev/test and DRF `min_value` integer-vs-Decimal warning on `DecimalField` validators).
