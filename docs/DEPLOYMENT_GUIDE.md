# Deployment Guide

## Production Architecture Recommendations
- **Frontend (`frontend/`):** Static React/Vite bundle deployed on **Vercel** or **Netlify** (or Nginx container via `frontend/Dockerfile`). Configure `VITE_API_BASE_URL=https://api.yourdomain.com/api/v1`.
- **Backend (`backend/`):** Python Django + Gunicorn container (`backend/Dockerfile`) deployed on **Render**, **Railway**, or container cloud with `DJANGO_SETTINGS_MODULE=config.settings.prod`.
- **Database:** Managed **MySQL 8.0** instance (e.g., AWS RDS, PlanetScale/Managed MySQL, Railway MySQL plugin — verify active provider plan supports MySQL 8.0 before provisioning).
- **Cache & Background Tasks:** Managed **Redis** instance for `REDIS_URL` and `CELERY_BROKER_URL`, plus a separate Celery worker service (`celery -A config worker -l info`).

## Production Checklist
1. Set `DJANGO_SETTINGS_MODULE=config.settings.prod`, `DJANGO_DEBUG=False`, and a strong `DJANGO_SECRET_KEY`.
2. Restrict `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` to your production frontend domain.
3. Run `python manage.py migrate` and `python manage.py collectstatic --noinput` during release.
4. Seed initial catalog if deploying fresh: `python manage.py seed_travel_data` (or disable demo users in production and load curated destinations only).
5. Configure health check probes on `GET /api/health/` (verifies database + cache status).
6. Restrict `VITE_OLA_MAPS_API_KEY` in Krutrim Cloud Console using exact full origins (`https://your-domain.com` or `http://localhost:5173` locally). Keep `OLA_MAPS_CLIENT_ID` / `OLA_MAPS_CLIENT_SECRET` (or an unrestricted server-side `OLA_MAPS_API_KEY`), `OPENWEATHER_API_KEY`, and `LLM_API_KEY` strictly on the backend.
