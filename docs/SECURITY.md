# Security Architecture & Controls

## Implemented Controls
1. **Password Security:** Django `AUTH_PASSWORD_VALIDATORS` + salted PBKDF2 hashing (`MD5` used only in isolated `config.settings.test` for test speed). Plaintext passwords are never stored or returned.
2. **JWT Token Lifecycle:** `djangorestframework-simplejwt` with 30-minute access tokens, 7-day refresh tokens, `ROTATE_REFRESH_TOKENS=True`, and `BLACKLIST_AFTER_ROTATION=True` on refresh/logout.
3. **Authorization & Ownership Isolation:**
   - Trips, itineraries, itinerary activities, expenses, wishlist items, saved trips, and chat conversations enforce strict `obj.user == request.user` checks.
   - Public trip sharing exposes sanitized read-only summaries via UUID4 `share_token` only when `is_shared=True`, excluding user email/account metadata.
   - Admin analytics, user management, review moderation, and destination writes enforce backend `IsAdminStaff` (`request.user.is_staff`).
4. **Rate Limiting:** DRF scoped throttles on authentication (`15/minute`), chatbot (`30/minute`), recommendations (`45/minute`), and general user/anon traffic.
5. **Input & Injection Protection:** Django ORM parameterized queries prevent SQL injection; DRF serializers + Zod schemas validate dates, counts, budgets, and currency codes; React escapes rendered text by default.
6. **Secret Management:** All server-side API keys (`OPENWEATHER_API_KEY`, `OLA_MAPS_API_KEY`, `LLM_API_KEY`) remain strictly server-side, while browser-side Ola Maps Web SDK rendering uses only domain-restricted `VITE_OLA_MAPS_API_KEY`. `.env` is excluded via `.gitignore`.
7. **Production Hardening (`config/settings/prod.py`):** Enforces `SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `HttpOnly` cookies, HSTS, `X_FRAME_OPTIONS="DENY"`, and `SECURE_CONTENT_TYPE_NOSNIFF`.
