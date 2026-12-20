# VoyageAI — Manual Browser QA Report

**Date:** 2026-12-20  
**Target URLs:**
- Frontend: `http://localhost:5173/` (Vite dev server)
- Backend: `http://127.0.0.1:8000/` (Django dev server)

**Browser Automation:** Connected to **Google Chrome** via `chrome_devtools` MCP.  
**Session Recording:** [recording.mp4](file:///C:/Users/Karth/.gemini/antigravity/brain/36dffedf-3224-4ecc-9e5f-60ae03a460e9/recording.mp4)

> **Evidence Standard:** Every status below comes strictly from the live Google Chrome session on `http://localhost:5173/` or the automated suites run immediately after the confirmed fixes. All secrets, API keys, and autofilled browser credentials were redacted.

---

## 1. Page-by-Page Browser QA Matrix

| # | Page / Area | Status | Actual Observations |
|---|---|---|---|
| 1 | **Landing Page** (`/`) | **PASS** *(Low defect fixed)* | Clean load, navbar, hero, CTAs, footer, all images HTTP `200`. Found `/favicon.ico` `404` and `Max $/day` placeholder (**both fixed**). |
| 2 | **Destinations Catalog** (`/destinations`) | **PASS** *(Low notes)* | 25 Indian destinations across 3 pages; all images HTTP `200` (incl. Munnar, Hyderabad, Varanasi, Pune, Srinagar, Leh, Darjeeling); search works (`Munnar` → 1 result). Low notes: un-debounced per-keystroke search and duplicate-like DB categories (`Nature` & `Nature & Wildlife`). |
| 3a | **Munnar Detail & OpenWeatherMap** (`/destinations/munnar`) | **PASS** *(Medium data note)* | Live OpenWeatherMap renders (`24°C`, Overcast Clouds, Feels Like `23°C`, Humidity `38%`, Wind `1.38 m/s`, Precip `0 mm`) + 5-day forecast (`2026-12-20` to `2026-12-24`). Legacy DB attractions `Eravikulam National Park` (`USD 0`) and `Munnar Tea Museum` (`USD 150`) show USD vs `Mattupetty Dam` (`INR 0`). |
| 3b | **Munnar Map Tab** (`/destinations/munnar?tab=map`) | **PASS** | Ola Maps vector tiles render cleanly (`planet`/`vectordata`/`street`/fonts/sprites HTTP `200`/`204`). Zooming **z12 → z13 → z14** produced **zero** `Expected value to be of type number, but found null instead.` or WebGL/tile errors. Nearby places loaded **Live Ola Places** (20) and switched to **Cached Ola Places** on revisit. Filter buttons (`All`, `Hotels`) update counts/list/markers cleanly. Clicking `Munnar Town` → `View Place Details` shows **`Website unavailable`** (no `/destinations/NA` link). |
| 4 | **Goa Interactive Route Planner** (`/destinations/goa?tab=map`) | **BLOCKED** *(Auth Required)* | Refined Route Planner UI renders cleanly (Origin/Destination dropdowns, Swap, Mode, Alternative routes checkbox, `Get Ola Route` / `Update Route`, `Clear Route`). Submitting `Nerul Goa` → `Panaji` returned `POST /api/v1/maps/directions/ [401]` and honestly displayed: **`Sign in required to calculate Ola Maps road directions.`** Found duplicate city name in geocode query (`Nerul+Goa+Goa`, **fixed**). |
| 5 | **Hotels & Dining** (`/stays-dining`) | **PASS** *(Low defect fixed)* | Default `My Current Location` shows honest permission-prompt banner. Switching to `Search a Destination` → `Munnar` loaded **20 live Ola hotels** with real addresses (no `NA`). Found `Max $/night (DB)` label (**fixed** to `Max ₹/night (DB)`). |
| 6 | **Dashboard** (`/dashboard`) | **BLOCKED** *(Auth Required)* | Correctly redirects unauthenticated user to `/login`. Authenticated view not tested without credentials. |
| 7 | **For You / Recommendations** (`/recommendations`) | **NOT TESTED** *(Auth Required)* | Requires signed-in browser session. |
| 8 | **Trips** (`/trips`, `/trips/:id`) | **NOT TESTED** *(Auth Required)* | Requires signed-in browser session. |
| 9 | **Wishlist** (`/wishlist`) | **NOT TESTED** *(Auth Required)* | Requires signed-in browser session. |
| 10 | **AI Assistant** (`/assistant`) | **NOT TESTED** *(Auth Required)* | Requires signed-in browser session (live Groq HTTP `200` verified separately in `LIVE_API_AUDIT.md`). |
| 11 | **Login & Registration** (`/login`, `/register`) | **PASS** *(Medium/Low UX notes)* | `/register` renders cleanly. Clearing fields on `/login` and submitting sent `POST /api/v1/auth/login/ [401]` with toast `No active account found with the given credentials` (client-side validation did not block empty/autofill-desynced submit). |

---

## 2. Live Integration Browser Results

| Integration | Feature | Status | Evidence |
|---|---|---|---|
| **Ola Maps** | Vector tiles & z12→z14 zoom | **PASS** | Tiles HTTP `200`/`204`; **zero** null-number or WebGL errors. One benign provider warning: `Source layer "3d_model" does not exist on source "vectordata"`. |
| **Ola Maps** | Nearby places (`Live` vs `Cached`) | **PASS** | Munnar: 20 live places on first load, cached on revisit. Hotels & Dining Munnar: 20 live hotels, clean addresses. |
| **Ola Maps** | Place details (`Website unavailable`) | **PASS** | `Munnar Town` renders `Website unavailable` (never `/destinations/NA`). |
| **Ola Maps** | Route Planner directions (authenticated) | **BLOCKED** | Unauthenticated `POST /api/v1/maps/directions/` returned honest `401` message. Verified live server-side in `LIVE_API_AUDIT.md` (`11.61 km / 17.2 mins`, `25 steps`, `2 alts`). |
| **OpenWeatherMap** | Current weather & 5-day forecast | **PASS** | Munnar rendered `24°C`, Overcast Clouds, Feels Like `23°C`, Humidity `38%`, Wind `1.38 m/s`, Precip `0 mm`, 5 forecast days. |
| **Groq LLM** | AI Assistant live UI chat | **NOT TESTED** | Requires signed-in browser session (live HTTP `200` verified in `LIVE_API_AUDIT.md`). |

---

## 3. Responsive Viewport Results

| Viewport | Size | Visual Status | Notes |
|---|---|---|---|
| Desktop | `1920 × 1080` | **PASS** | Landing page layout, navbar, hero, cards, footer balanced. |
| Laptop | `1366 × 768` | **PASS** | Landing page layout clean and readable. |
| Tablet | `768 × 1024` | **PASS** | Responsive grid and header adapt cleanly. |
| Mobile | `390 × 844` | **PASS** | Checked `/` and `/destinations/munnar?tab=map`. Navbar collapses cleanly to `Toggle mobile menu` drawer exposing all links. |

> **Caveat:** Programmatic DOM `document.documentElement.scrollWidth > window.innerWidth` overflow check was **NOT TESTED** (`evaluate_script` disabled by browser policy).

---

## 4. Defects Found & Fixes Applied

| Severity | Page | Issue | Status |
|---|---|---|---|
| **Low** | Landing (`/`) | Missing `/favicon.ico` (`404` in console) | **FIXED & RE-VERIFIED (PASS)** — Added inline SVG forest/amber favicon in `frontend/index.html`. Zero `404` in Chrome. |
| **Low** | Landing (`/`) | Hero input placeholder `Max $/day` mismatched `₹` cards | **FIXED & RE-VERIFIED (PASS)** — Updated to `Max ₹/day` in `frontend/src/pages/LandingPage.tsx`. |
| **Low** | Hotels & Dining (`/stays-dining`) | Filter placeholder `Max $/night (DB)` used `$` | **FIXED & RE-VERIFIED (PASS)** — Updated to `Max ₹/night (DB)` in `frontend/src/pages/HotelsRestaurantsPage.tsx`. |
| **Low** | Goa Map (`?tab=map`) | Duplicate city name in geocode query (`Nerul Goa Goa`) | **FIXED & RE-VERIFIED (PASS)** — Chrome confirmed `GET /api/v1/maps/geocode/search/?q=Nerul+Goa&limit=1 [200]`. |
| **Low** | Destinations (`/destinations`) | Un-debounced search fired 6 requests for `Munnar` | **FIXED & RE-VERIFIED (PASS)** — Added 300ms debounce in `frontend/src/pages/DestinationsPage.tsx`. Chrome fired only **1** request (`?search=Munnar`). |
| **Low** | Register (`/register`) | Missing `id`/`name`/`autoComplete` caused autofill to put email into `Username` | **FIXED & RE-VERIFIED (PASS)** — Added explicit `id`/`htmlFor`/`autoComplete` in `frontend/src/pages/AuthPages.tsx`. Autofill no longer populates `Username` with email. |
| **Medium** | Login (`/login`) | Earlier `fill_form` clear sent `POST /api/v1/auth/login/ [401]` | **VERIFIED PASS (4/4 negative cases)** — Chrome autofill resisted `fill_form`. With real keyboard clear (`Ctrl+A` → `Backspace`): empty email/password, invalid email, and empty password ALL show inline Zod errors with **zero network requests**; incorrect credentials return HTTP `401` toast. |
| **Medium** | Munnar Detail (`/destinations/munnar`) | Legacy DB attractions store `USD` (`Eravikulam`, `Tea Museum`) vs `Mattupetty Dam` (`INR`) | **ROOT CAUSE IDENTIFIED (DB untouched)** — `Attraction.currency` (plus `Destination`, `Hotel`, `Restaurant`) defaults to `"USD"` in `backend/apps/destinations/models.py`. `Munnar Tea Museum` (`149.81`, `curated_seed`) is clearly ~₹150 saved with the default `USD`. Proposed fix awaiting approval. |
| **Low** | Destinations (`/destinations`) | Duplicate-like legacy DB categories (`Nature` & `Nature & Wildlife`) | **ROOT CAUSE IDENTIFIED (DB untouched)** — `Nature` (`id=1`, `slug=nature`) has **1** destination (`munnar`); `Nature & Wildlife` (`id=6`, `slug=nature-wildlife`) has **14** destinations. Proposed fix awaiting approval. |
| **Low** | Ola Maps Vector Style | Benign console warning: `Source layer "3d_model" does not exist on source "vectordata"` | **Upstream Provider** — Non-blocking, map renders properly. |

---

## 5. Final Regression Suite (Post-Fix)
- **Django `manage.py check`:** **PASS** (`0 issues`)
- **Migrations (`makemigrations --check --dry-run`):** **PASS** (`No changes detected`)
- **Backend `pytest`:** **PASS** (`53 passed, 0 failed`, 64 warnings, 22.58s)
- **Frontend `tsc --noEmit`:** **PASS** (`0 errors`)
- **Frontend `vitest` (`npm test -- --run`):** **PASS** (`26 passed, 0 failed`, 10.25s)
- **Frontend production build (`npm run build`):** **PASS** (built cleanly in 19.79s)

---

## 6. Final QA Verdict
**PASS (All Public Flows & Negative Login Validation) / Staging-Ready Pending Authenticated Browser Check.**  
No Critical or High-severity defects were found in the live Chrome session. Before AWS production deployment:
1. Run one signed-in browser pass covering **valid login/logout**, **Goa Route Planner directions**, **Dashboard**, **Recommendations**, **Trips**, **Wishlist**, **Review submission**, and **Groq AI Assistant**.
2. Approve & apply the DB currency/category cleanup (`Munnar` attraction `USD → INR`, `models.py` default `currency="INR"`, attach `munnar` to `Nature & Wildlife` and retire `Nature`).
3. Switch deployment to `config.settings.prod` (`DEBUG=False`, MySQL, HTTPS cookies, `collectstatic`).
