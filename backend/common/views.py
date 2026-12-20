from django.core.cache import cache
from django.db import connections
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthCheckView(APIView):
    """Health check endpoint verifying database and cache responsiveness."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = []

    def get(self, request):
        db_ok = False
        cache_ok = False
        try:
            with connections["default"].cursor() as cursor:
                cursor.execute("SELECT 1")
                db_ok = cursor.fetchone() is not None
        except Exception:
            db_ok = False

        try:
            cache.set("health_ping", "ok", 10)
            cache_ok = cache.get("health_ping") == "ok"
        except Exception:
            cache_ok = False

        healthy = db_ok and cache_ok
        return Response(
            {
                "status": "healthy" if healthy else "degraded",
                "database": "up" if db_ok else "down",
                "cache": "up" if cache_ok else "down",
            },
            status=status.HTTP_200_OK if healthy else status.HTTP_503_SERVICE_UNAVAILABLE,
        )
