# Environment Setup

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. Never commit `.env` files.

## Backend Variables (`backend/.env`)
| Variable | Default / Example | Description |
|---|---|---|
| `DJANGO_ENV` | `development` | `development` or `production` |
| `DJANGO_SECRET_KEY` | *(random 50+ char string)* | Required in production; never reuse dev key |
| `DJANGO_DEBUG` | `True` / `False` | Must be `False` in production |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated hostnames |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Allowed frontend origins |
| `FRONTEND_BASE_URL` | `http://localhost:5173` | Used in verification & password reset emails |
| `DB_ENGINE` | `mysql` | `mysql` (recommended) or `sqlite` (local fallback) |
| `DB_NAME` | `travel_planner` | MySQL database name |
| `DB_USER` | `root` | MySQL username |
| `DB_PASSWORD` | *(secret)* | MySQL password |
| `DB_HOST` | `127.0.0.1` | MySQL host |
| `DB_PORT` | `3306` | MySQL port |
| `REDIS_URL` | `redis://127.0.0.1:6379/1` | Leave empty locally to use `LocMemCache` |
| `CELERY_BROKER_URL` | `redis://127.0.0.1:6379/0` | Leave empty locally for eager task execution |
| `REC_CONTENT_WEIGHT` | `0.65` | Content-based weight in hybrid score |
| `REC_COLLAB_WEIGHT` | `0.35` | Collaborative filtering weight in hybrid score |
| `REC_MIN_RATINGS_FOR_CF` | `5` | Minimum ratings required before activating CF |
| `OPENWEATHER_API_KEY` | *(optional)* | Server-side OpenWeatherMap key |
| `OLA_MAPS_API_KEY` | *(optional)* | Server-side Ola Maps key **without browser domain restrictions** (server requests omit `Origin`) |
| `OLA_MAPS_CLIENT_ID` | *(optional)* | Server-side Ola Maps OAuth 2.0 `client_id` (alternative to unrestricted `OLA_MAPS_API_KEY`) |
| `OLA_MAPS_CLIENT_SECRET` | *(optional)* | Server-side Ola Maps OAuth 2.0 `client_secret` (pair with `OLA_MAPS_CLIENT_ID`) |
| `OLA_MAPS_ENABLE_API` | `True` | Master toggle to enable/pause external Ola Maps requests |
| `OLA_MAPS_MONTHLY_SOFT_LIMIT` | `50000` | Safety threshold below Ola Maps free monthly allowance |
| `VITE_OLA_MAPS_API_KEY` | *(optional)* | Browser Ola Maps key (`frontend/.env`); whitelist exact origin+port (`http://localhost:5173,http://127.0.0.1:5173`) |
| `LLM_API_KEY` | *(optional)* | OpenAI-compatible API key for AI Travel Assistant |
| `LLM_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible base URL |
| `LLM_MODEL` | `gpt-4o-mini` | Chat completions model identifier |
