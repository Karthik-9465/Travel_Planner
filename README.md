# VoyageAI — AI-Powered Smart Travel Planning & Personalized Recommendation Platform

VoyageAI is a full-stack travel planning platform that helps users discover destinations, receive personalized AI recommendations, generate structured itineraries, manage travel budgets, and access real-time travel information.

Built with React, TypeScript, Django REST Framework, and a hybrid machine-learning recommendation engine, VoyageAI combines personalized travel discovery with practical trip-management tools.

---

## Key Features

### 1. Marketing & Destination Discovery
- Modern landing page with destination search.
- Featured destinations and recommendation previews.
- Destination search, filtering, sorting, and pagination.
- Destination details, attractions, hotels, restaurants, and traveler reviews.
- Multi-attribute filtering based on location, category, budget, popularity, and interests.

### 2. Authentication & Security
- User registration and login.
- JWT authentication with access and refresh token rotation.
- Token blacklisting and logout.
- Password reset and email verification workflows.
- Rate limiting and resource ownership validation.
- Protected user and staff operations.

### 3. Personalized Travel Preferences
- Seven-dimensional travel interest profiling.
- Budget range configuration.
- Accommodation and transportation preferences.
- Travel companion preferences.
- Travel pace and duration preferences.

### 4. Hybrid AI Recommendation Engine

VoyageAI implements a hybrid recommendation approach combining content-based and collaborative filtering.

**Content-Based Filtering**
- TF-IDF feature extraction.
- Cosine similarity.
- Seven-dimensional travel preference vectors.
- Budget compatibility scoring.

**Collaborative Filtering**
- User-based cosine similarity.
- Destination rating interactions.
- Personalized recommendations using similar user preferences.

**Recommendation Configuration**
- Content-based weight: 0.65
- Collaborative filtering weight: 0.35
- Cold-start fallback for new users.
- Explainable recommendation match reasons.
- Offline evaluation using Precision@K, Recall@K, and NDCG@K.

### 5. Smart Trip Planner & AI Itinerary Generator
- Create, edit, duplicate, and delete trips.
- Controlled trip-sharing links.
- Day-by-day itinerary generation.
- Morning, afternoon, and evening activity organization.
- Regenerate individual days.
- Add, edit, delete, and reorder activities.

### 6. Smart Budget Planner
- Category-based expense breakdown.
- Planned, actual, and remaining budget tracking.
- Cost-per-person calculations.
- Currency conversion support.
- Budget threshold alerts.
- Interactive charts using Recharts.

### 7. External API Integrations
- OpenWeatherMap current weather and five-day forecasts.
- Ola Maps Web SDK integration.
- Ola Maps Places, Geocoding, and Directions services through backend proxies.
- Monthly API usage controls and spatial fallback.
- Trip-grounded LLM travel assistant.
- Persistent assistant conversation history and retry handling.

### 8. User & Staff Dashboards
- User travel analytics.
- Wishlist and saved trips.
- Staff-only administration dashboard.
- User management.
- Review moderation.
- Destination management.
- Recommendation evaluation.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| UI & Styling | Tailwind CSS |
| Charts | Recharts |
| Backend | Python, Django 5.1.4, Django REST Framework |
| Authentication | SimpleJWT |
| Background Tasks | Celery |
| Caching & Message Broker | Redis |
| Database | TiDB Cloud (MySQL-compatible), MySQL |
| Machine Learning | Scikit-learn, TF-IDF, Cosine Similarity |
| Maps | Ola Maps |
| Weather | OpenWeatherMap |
| API Documentation | drf-spectacular |
| Static Files | WhiteNoise |
| Production Server | Gunicorn |
| Backend Hosting | Render |
| Version Control | Git, GitHub |

---

## System Architecture

```text
                 USER
                  |
                  v
       React + TypeScript Frontend
             (Vite SPA)
                  |
                  v
          Django REST API
                  |
       +----------+-----------+
       |          |           |
       v          v           v
   SimpleJWT   AI Engine   External APIs
       |          |           |
       |          v           |
       |    Scikit-learn      |
       |   Recommendation     |
       |       System         |
       |                      |
       +----------+-----------+
                  |
                  v
             TiDB Cloud
          (MySQL Compatible)
                  |
                  v
          Redis + Celery
          Background Tasks
```

---

## Project Structure

```text
Travel_Planner/
│
├── .gitignore
├── docker-compose.yml
├── README.md
│
└── backend/
    ├── .dockerignore
    ├── .env.example
    ├── Dockerfile
    ├── manage.py
    ├── pytest.ini
    ├── requirements.txt
    │
    ├── apps/
    │   ├── accounts/
    │   │   ├── migrations/
    │   │   ├── admin.py
    │   │   ├── apps.py
    │   │   ├── models.py
    │   │   ├── serializers.py
    │   │   ├── urls.py
    │   │   └── views.py
    │   │
    │   ├── analytics/
    │   │   ├── apps.py
    │   │   ├── urls.py
    │   │   └── views.py
    │   │
    │   ├── budgets/
    │   │   ├── migrations/
    │   │   ├── admin.py
    │   │   ├── apps.py
    │   │   ├── models.py
    │   │   ├── serializers.py
    │   │   ├── services.py
    │   │   ├── urls.py
    │   │   └── views.py
    │   │
    │   ├── chatbot/
    │   │   ├── migrations/
    │   │   ├── admin.py
    │   │   ├── apps.py
    │   │   ├── budget_validator.py
    │   │   ├── models.py
    │   │   ├── serializers.py
    │   │   ├── services.py
    │   │   ├── urls.py
    │   │   └── views.py
    │   │
    │   ├── destinations/
    │   │   ├── management/
    │   │   │   └── commands/
    │   │   │       ├── seed_indian_destinations.py
    │   │   │       └── seed_travel_data.py
    │   │   ├── migrations/
    │   │   ├── admin.py
    │   │   ├── apps.py
    │   │   ├── filters.py
    │   │   ├── models.py
    │   │   ├── serializers.py
    │   │   ├── urls.py
    │   │   └── views.py
    │   │
    │   ├── itinerary/
    │   │   ├── migrations/
    │   │   ├── admin.py
    │   │   ├── apps.py
    │   │   ├── models.py
    │   │   ├── serializers.py
    │   │   ├── services.py
    │   │   ├── urls.py
    │   │   └── views.py
    │   │
    │   ├── reviews/
    │   │   ├── migrations/
    │   │   ├── admin.py
    │   │   ├── apps.py
    │   │   ├── models.py
    │   │   ├── serializers.py
    │   │   ├── urls.py
    │   │   └── views.py
    │   │
    │   ├── trips/
    │   │   ├── migrations/
    │   │   ├── admin.py
    │   │   ├── apps.py
    │   │   ├── models.py
    │   │   ├── serializers.py
    │   │   ├── urls.py
    │   │   └── views.py
    │   │
    │   ├── weather/
    │   │   ├── apps.py
    │   │   ├── services.py
    │   │   ├── urls.py
    │   │   └── views.py
    │   │
    │   └── wishlist/
    │       ├── migrations/
    │       ├── admin.py
    │       ├── apps.py
    │       ├── models.py
    │       ├── serializers.py
    │       ├── urls.py
    │       └── views.py
    │
    ├── common/
    │   ├── exceptions.py
    │   ├── models.py
    │   ├── pagination.py
    │   ├── permissions.py
    │   ├── throttling.py
    │   └── views.py
    │
    ├── config/
    │   ├── settings/
    │   │   ├── base.py
    │   │   ├── dev.py
    │   │   ├── prod.py
    │   │   └── test.py
    │   ├── token_blacklist_migrations/
    │   │   ├── 0001_initial.py
    │   │   ├── 0002_outstandingtoken_jti_hex.py
    │   │   ├── 0003_auto_20171017_2007.py
    │   │   ├── 0004_auto_20171017_2013.py
    │   │   ├── 0005_remove_outstandingtoken_jti.py
    │   │   ├── 0006_auto_20171017_2113.py
    │   │   ├── 0007_auto_20171017_2214.py
    │   │   ├── 0008_migrate_to_bigautofield.py
    │   │   ├── 0010_fix_migrate_to_bigautofield.py
    │   │   ├── 0011_linearizes_history.py
    │   │   └── 0012_alter_outstandingtoken_user.py
    │   ├── asgi.py
    │   ├── celery.py
    │   ├── urls.py
    │   └── wsgi.py
    │
    ├── certs/
    │   └── isrgrootx1.pem
    │
    └── tests/
        ├── budget_edge_tests.py
        ├── chatbot_api_tests.py
        ├── chatbot_error_tests.py
        └── chatbot_security_tests.py
```

---

## Local Development Setup

### Prerequisites

- Python 3.10+
- Node.js and npm
- MySQL-compatible database
- Redis (if using background tasks)
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Karthik-9465/Travel_Planner.git
cd Travel_Planner
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment.

**Windows PowerShell:**

```powershell
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the backend environment variables using `.env.example`.

Run migrations:

```bash
python manage.py migrate
```

Start the Django development server:

```bash
python manage.py runserver
```

Backend development URL:

```text
http://127.0.0.1:8000/
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Configure the frontend environment variables using the variable names expected by the frontend application.

Start the Vite development server:

```bash
npm run dev
```

Frontend development URL:

```text
http://localhost:5173/
```

---

## Production Deployment

VoyageAI's backend production configuration uses Render and TiDB Cloud.

### Backend Hosting — Render

- Runtime: Python 3
- Root directory: `backend`
- Build command:

```bash
pip install -r requirements.txt
```

- Start command:

```bash
gunicorn config.wsgi:application --bind 0.0.0.0:$PORT
```

### Database — TiDB Cloud

The production database uses TiDB Cloud Starter, a MySQL-compatible distributed SQL database.

- Database: `voyageai_db`
- Connection: Secure TLS connection.
- Port: `4000`
- Region: AWS Singapore.

### Production Environment Configuration

Configure the following environment variables in the Render dashboard. Use actual credentials only in Render's environment settings.

```env
DJANGO_SETTINGS_MODULE=config.settings.prod
DJANGO_DEBUG=False
DJANGO_SECRET_KEY=<your-secure-secret-key>

DB_ENGINE=mysql
DB_NAME=voyageai_db
DB_HOST=<your-tidb-host>
DB_PORT=4000
DB_USER=<your-tidb-username>
DB_PASSWORD=<your-tidb-password>
DB_SSL_CA=certs/isrgrootx1.pem

ALLOWED_HOSTS=<your-render-backend-hostname>
CORS_ALLOWED_ORIGINS=<your-frontend-origin>
```

Additional API keys and optional service configurations should be added according to the integrations enabled in the deployment.

**Security:** Never commit `.env` files, passwords, API keys, or production secrets to GitHub.

---

## Machine Learning Evaluation

The hybrid recommendation engine is evaluated using offline ranking metrics:

- Precision@K
- Recall@K
- Normalized Discounted Cumulative Gain (NDCG@K)

The recommendation engine also supports cold-start handling and explainable match reasons.

---

## Security Considerations

- JWT-based authentication.
- Refresh-token rotation and blacklisting.
- HTTPS enforcement in production.
- Secure session and CSRF cookie settings.
- Database TLS certificate verification.
- Environment-based secret management.
- CORS configuration.
- User resource ownership validation.
- Rate limiting for protected operations.

---

## Future Enhancements

- Advanced itinerary optimization.
- Improved recommendation personalization.
- Additional travel service integrations.
- Enhanced analytics and reporting.
- Scalable background processing.

---

## Repository

**GitHub:** https://github.com/Karthik-9465/Travel_Planner

---

## Project Information

**Project:** VoyageAI — AI-Based Smart Travel Planning & Personalized Recommendation Platform

**Category:** Full-Stack Development | Machine Learning | Travel Technology

**Architecture:** Full-Stack SaaS Application

**Backend:** Django REST Framework

**Frontend:** React + TypeScript

**Database:** TiDB Cloud / MySQL-compatible

**Recommendation Engine:** Hybrid Machine Learning

---

*VoyageAI — Discover destinations. Plan smarter. Travel better.*