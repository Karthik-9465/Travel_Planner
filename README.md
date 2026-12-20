# VoyageAI — AI-Based Smart Travel Planning & Personalized Recommendation System

A production-grade full-stack SaaS travel planning platform powered by **React + TypeScript + Vite + Tailwind CSS**, **Django REST Framework + SimpleJWT + Celery + Redis**, **MySQL 8.0**, and a **Scikit-learn Hybrid Recommendation Engine**.

## Core Modules Implemented
- **Marketing Landing Page:** Hero search, how it works, featured destinations, live public recommendation preview, platform features, demonstration testimonials, FAQ, and working CTAs.
- **Authentication & Security:** Registration, login, JWT access/refresh token rotation + blacklisting, password reset flow, email verification, rate limiting, and resource ownership isolation.
- **Onboarding & Travel Preferences:** 7-dimension interest sliders, budget ranges, accommodation/transport preferences, companion style, pace, and duration.
- **Destination Discovery & Details:** Search, multi-attribute filtering (location, category, budget, popularity, interests), sorting, pagination, attractions, hotels, restaurants, and traveler reviews.
- **Hybrid AI Recommendation Engine:** Content-Based Filtering (TF-IDF + cosine similarity + 7D vector + budget compatibility) + Collaborative Filtering (user-based cosine similarity on `DestinationRating`) with configurable weights (`0.65` / `0.35`), honest cold-start fallback, explainable match reasons, and offline metrics (`Precision@K`, `Recall@K`, `NDCG@K`).
- **Smart Trip Planner & AI Itinerary Generator:** Create/edit/duplicate/delete trips, controlled share links, Morning/Afternoon/Evening day-by-day generation, day regeneration, activity CRUD, and reordering.
- **Smart Budget Planner:** Category breakdown charts (`Recharts`), planned vs. actual vs. remaining, cost per person, currency conversion handling, and budget threshold alerts.
- **External Integrations (Server-Side Proxies):** OpenWeatherMap current + 5-day forecast, Ola Maps (Web SDK + Places, Geocoding, Directions proxy with monthly usage controls and spatial fallback), and trip-grounded LLM Travel Assistant with persistent history & retry.
- **User & Staff Admin Dashboards:** User travel analytics, wishlist/saved trips, and staff-only admin KPIs, user management, review moderation, destination management, and recommendation evaluation.

## Quick Start (Local)
See [docs/INSTALLATION_GUIDE.md](docs/INSTALLATION_GUIDE.md) and [docs/ENVIRONMENT_SETUP.md](docs/ENVIRONMENT_SETUP.md).

## Documentation Index
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)
- [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md)
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
- [docs/INSTALLATION_GUIDE.md](docs/INSTALLATION_GUIDE.md)
- [docs/ENVIRONMENT_SETUP.md](docs/ENVIRONMENT_SETUP.md)
- [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md)
- [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md)
