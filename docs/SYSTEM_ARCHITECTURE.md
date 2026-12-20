# System Architecture — AI-Based Smart Travel Planning and Personalized Recommendation System

## 1. High-Level Architecture

```mermaid
flowchart LR
    User["User Browser (React + TypeScript + Vite)"]
    API["Django REST Framework API (/api/v1)"]
    Auth["SimpleJWT + RBAC + Rate Limiter"]
    Rec["Hybrid ML Engine (Pandas / NumPy / Scikit-learn)"]
    Celery["Celery Workers"]
    Redis[("Redis Cache & Broker")]
    MySQL[("MySQL 8.0 Database")]
    Weather["OpenWeatherMap API"]
    Maps["Ola Maps Web SDK & REST APIs"]
    LLM["Configurable LLM API"]

    User -->|HTTPS + JWT| API
    API --> Auth
    API --> Rec
    API --> MySQL
    API --> Redis
    API --> Celery
    Celery --> Redis
    Celery --> MySQL
    API -->|Server-side proxy + cache| Weather
    API -->|Server-side proxy + cache| Maps
    API -->|Server-side grounded prompt| LLM
```

## 2. Layered Backend Architecture
1. **API Layer (`views.py`, `serializers.py`, `urls.py`):** Request validation, OpenAPI schema annotations (`drf-spectacular`), permission enforcement, pagination, throttling.
2. **Service Layer (`services.py`):** Business logic isolated from HTTP transport (hybrid recommendation computation, itinerary generation, budget calculations, weather/maps/LLM orchestration).
3. **Persistence Layer (`models.py`):** Normalized MySQL 8.0 schema using Django ORM, explicit foreign keys, unique constraints, and composite indexes.
4. **Async & Caching Layer (`celery.py`, `tasks.py`, Redis):** Caches destination weather and Places results, logs recommendation evaluations, and supports async recommendation precomputation / email dispatch.

## 3. Frontend Architecture
- **State Separation:** Server state managed by TanStack Query (`useQuery`, `useMutation`, cache invalidation); auth/session state in `AuthContext` backed by Axios interceptors for silent refresh token rotation.
- **Validation:** React Hook Form + Zod schemas mirror backend validation rules for dates, budgets, traveler counts, ratings, and credentials.
- **Code Splitting & Performance:** Route-level lazy loading (`React.lazy` + `Suspense`), skeleton placeholders, responsive mobile-first layouts.

## 4. Security Boundaries
- Zero third-party API secrets in frontend bundles.
- Strict resource ownership permissions (`trip.user == request.user`, `wishlist.user == request.user`, `conversation.user == request.user`).
- Staff-only admin endpoints enforce `IsAdminUser` (`request.user.is_staff`).
- Controlled trip sharing exposes only sanitized read-only trip + itinerary summaries via unguessable UUID `share_token`.
