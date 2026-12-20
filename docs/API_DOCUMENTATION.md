# API Documentation (`/api/v1/`)

Interactive OpenAPI schema and Swagger UI are served by Django via `drf-spectacular`:
- Schema JSON/YAML: `GET /api/v1/schema/`
- Swagger UI: `GET /api/v1/docs/`
- ReDoc: `GET /api/v1/redoc/`
- Health Check: `GET /api/health/`

## Authentication (`/api/v1/auth/`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/register/` | Public | Register user, create profile/preferences, issue JWT pair |
| POST | `/auth/login/` | Public | Authenticate email/password and return JWT + user summary |
| POST | `/auth/refresh/` | Public | Rotate refresh token and issue new access token |
| POST | `/auth/logout/` | Bearer | Blacklist refresh token |
| GET/PATCH | `/auth/me/` | Bearer | Retrieve or update basic user info |
| POST | `/auth/verify-email/` | Public | Confirm UUID email verification token |
| POST | `/auth/resend-verification/` | Bearer | Re-send verification email |
| POST | `/auth/password-reset/` | Public | Dispatch password reset link |
| POST | `/auth/password-reset/confirm/` | Public | Confirm uid + token + new password |
| POST | `/auth/change-password/` | Bearer | Update password for authenticated user |

## Profiles & Onboarding (`/api/v1/profiles/`)
- `GET/PATCH /profiles/me/` — UserProfile details
- `GET/PUT/PATCH /profiles/preferences/` — TravelPreference configuration
- `POST /profiles/onboarding/` — Complete onboarding and persist preferences

## Destinations & Discovery (`/api/v1/destinations/`)
- `GET /destinations/categories/` — List categories
- `GET /destinations/catalog/` — Filterable, searchable, paginated destinations (`?search=`, `?location=`, `?category=`, `?min_budget=`, `?max_budget=`, `?min_popularity=`, `?interest=`, `?ordering=`)
- `GET /destinations/catalog/{slug}/` — Full destination detail with attractions, hotels, restaurants
- `POST/PATCH/DELETE /destinations/catalog/` — Staff-only catalog management
- `GET /destinations/hotels/`, `/destinations/restaurants/`, `/destinations/attractions/` — Filterable discovery endpoints

## Recommendations (`/api/v1/recommendations/`)
- `GET /recommendations/me/?limit=8` — Personalized hybrid recommendations with scores, matching interests, cold-start status, and explanations
- `GET /recommendations/preview/?interests=...&max_budget=...` — Public interest/popularity preview
- `GET /recommendations/evaluate/?k=5` — Staff-only offline evaluation (`Precision@K`, `Recall@K`, `NDCG@K`)

## Trips, Itineraries & Budgets
- `GET/POST /trips/`, `GET/PATCH/DELETE /trips/{id}/` — Owned trip CRUD
- `POST /trips/{id}/duplicate/` — Duplicate trip plan
- `POST /trips/{id}/toggle-share/` — Enable/disable or rotate share token
- `GET /trips/shared/{share_token}/` — Public read-only shared trip view
- `GET/POST /itineraries/trip/{trip_id}/` — Fetch or generate day-by-day itinerary
- `POST /itineraries/trip/{trip_id}/days/{day_number}/regenerate/` — Regenerate specific day
- `POST/PATCH/DELETE /itineraries/activities/{id}/`, `POST /itineraries/activities/reorder/` — Activity customization
- `GET /budgets/summary/{trip_id}/` — Category totals, remaining, per-person, alerts
- `GET/POST/PATCH/DELETE /budgets/expenses/` — Expense CRUD

## Weather, Maps, Chatbot, Wishlist, Reviews & Analytics
- `GET /weather/destination/{slug}/` — OpenWeatherMap proxy (or honest unavailable status)
- `GET /maps/config/`, `/maps/destination/{slug}/markers/`, `/maps/destination/{slug}/places/`, `/maps/trip/{trip_id}/route/`
- `GET /chatbot/status/`, `GET/POST/DELETE /chatbot/conversations/`, `POST /chatbot/conversations/{id}/messages/`, `POST /chatbot/conversations/{id}/retry/`
- `GET/POST/DELETE /wishlist/items/`, `GET/POST/DELETE /wishlist/saved-trips/`
- `POST /reviews/rate/`, `GET/POST/PATCH/DELETE /reviews/items/`
- `GET /analytics/dashboard/` — Authenticated user dashboard summary
- `GET /analytics/admin/overview/`, `/analytics/admin/users/`, `PATCH /analytics/admin/users/{id}/`, `/analytics/admin/reviews/`, `PATCH/DELETE /analytics/admin/reviews/{id}/`
