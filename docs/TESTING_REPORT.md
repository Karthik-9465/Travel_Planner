# Testing & Verification Report — VoyageAI

## 1. Test Execution Summary

| Suite | Command | Scope | Observed Result |
|---|---|---|---|
| Django System Check | `python backend\manage.py check` | Configuration, models, URLs, installed apps | **Passed** (`0 issues`) |
| Backend Automated Suite (`pytest`) | `pytest` (`config.settings.test`) | Auth/JWT lifecycle, email verify, password reset, Hybrid ML engine, cold-start/CF, Trip/Itinerary/Budget, Weather/Chatbot mocks, Admin RBAC, E2E workflow, OpenAPI schema | **7 / 7 passed** in `23.07s` |
| Frontend TypeScript & Production Build | `npm run build` (`tsc -b && vite build`) | Strict TypeScript type checking + Vite code-split production bundle | **Passed** in `24.55s` (`0 errors`) |
| Frontend Component & Validation Suite (`vitest`) | `npm test` (`vitest run`) | Zod validation schemas, `DestinationCard`, `ProtectedRoute` redirect, `LoginPage` validation | **7 / 7 passed** in `8.78s` |

## 2. Observed Performance & ML Evaluation Measurements
- **Hybrid Recommendation Generation (`recommend_for_user`, limit=8):** `0.1403s` (target: `< 3.0s`)
- **5-Day Itinerary Generation (`generate_for_trip`):** `0.104s` (`5` days generated; target: `< 5.0s`)
- **Offline Evaluation (`evaluate_offline_metrics(k=5)` over 5 seeded multi-rating users):**
  - `Precision@5`: `0.48`
  - `Recall@5`: `0.70`
  - `NDCG@5`: `0.6183`

## 3. Environment & Integration Verification Notes
- **Database Verification:** All 14 Django app migrations (`0001_initial.py`) were generated cleanly for relational MySQL 8.0 compatibility (with FK constraints, unique constraints, and composite indexes). Local automated execution ran against SQLite (`DB_ENGINE=sqlite`) because local MySQL80 root password credentials were not supplied in the workspace and Docker daemon was not installed locally. Live MySQL 8.0 and Redis connectivity must be verified against the target environment using `docker compose up` or configured credentials in `backend/.env`.
- **External APIs:** `OPENWEATHER_API_KEY`, `OLA_MAPS_API_KEY`, `VITE_OLA_MAPS_API_KEY`, and `LLM_API_KEY` are intentionally unset in isolated local test runs; unconfigured states were verified to return honest unavailable statuses without fabricating responses, and OpenWeatherMap, Ola Maps, + LLM API flows were additionally verified via mocked HTTP provider tests.
- **Browser E2E UI:** Full API end-to-end flow was verified in `backend/tests/test_e2e_workflow.py` and UI component/routing/validation tests in `frontend/src/test/app.test.tsx`; full headless Playwright browser click-through against running dev servers was not executed in this environment.
