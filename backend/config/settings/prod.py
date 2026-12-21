import os
from .base import *  # noqa: F401, F403

DEBUG = False

# TiDB Cloud TLS configuration
DATABASES["default"]["OPTIONS"].update({
    "ssl": {
        "ca": os.getenv(
            "DB_SSL_CA",
            str(BASE_DIR / "certs" / "isrgrootx1.pem"),
        ),
        "check_hostname": True,
    }
})

if SECRET_KEY == "dev-insecure-change-in-production":
    raise RuntimeError("DJANGO_SECRET_KEY must be configured in production.")

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = os.getenv("SECURE_SSL_REDIRECT", "True").lower() == "true"
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_HTTPONLY = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"

STORAGES = {
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}

# TiDB-compatible Simple JWT migrations
MIGRATION_MODULES = {
    'token_blacklist': 'config.token_blacklist_migrations',
}
