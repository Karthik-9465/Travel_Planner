from .base import *  # noqa: F401, F403

DEBUG = False
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
CELERY_TASK_ALWAYS_EAGER = True

# Isolate external integrations from local .env during tests
OPENWEATHER_API_KEY = ""
OLA_MAPS_API_KEY = ""
OLA_MAPS_CLIENT_ID = ""
OLA_MAPS_CLIENT_SECRET = ""
OLA_MAPS_ENABLE_API = True
OLA_MAPS_MONTHLY_SOFT_LIMIT = 50000
OLA_MAPS_ENFORCE_LIMIT = True
OLA_USAGE_COUNTER_FILE = None
LLM_API_KEY = ""

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "travel-planner-test-cache",
    }
}

# Disable throttling in unit tests unless explicitly tested
REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_THROTTLE_RATES": {
        "anon": "10000/minute",
        "user": "10000/minute",
        "auth": "10000/minute",
        "chatbot": "10000/minute",
        "recommendations": "10000/minute",
        "maps_external": "10000/minute",
    },
}
