# Installation Guide

## Prerequisites
- Python 3.10+
- Node.js 20+ (verified with Node v24.11.1 / npm 11.6.2)
- MySQL 8.0+ (or Docker Compose for containerized MySQL + Redis)
- Redis 7+ (optional in local dev; required for production caching & Celery workers)

## Option A: Docker Compose (Recommended for Full Stack with MySQL + Redis)
1. Copy `backend/.env.example` to `backend/.env` and set secrets/API keys.
2. Run:
   ```bash
   docker compose up --build
   ```
3. Frontend: `http://localhost:5173` • Backend API: `http://localhost:8000` • Swagger UI: `http://localhost:8000/api/v1/docs/`

## Option B: Local Manual Setup
### 1. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your MySQL credentials (or set DB_ENGINE=sqlite for quick local dev)
python manage.py migrate
python manage.py seed_travel_data
python manage.py runserver 8000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` requests automatically to `http://127.0.0.1:8000`.
