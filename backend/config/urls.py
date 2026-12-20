from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView
from common.views import HealthCheckView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", HealthCheckView.as_view(), name="health-check"),
    path("api/v1/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/v1/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/profiles/", include("apps.profiles.urls")),
    path("api/v1/destinations/", include("apps.destinations.urls")),
    path("api/v1/recommendations/", include("apps.recommendations.urls")),
    path("api/v1/trips/", include("apps.trips.urls")),
    path("api/v1/itineraries/", include("apps.itinerary.urls")),
    path("api/v1/budgets/", include("apps.budgets.urls")),
    path("api/v1/weather/", include("apps.weather.urls")),
    path("api/v1/maps/", include("apps.maps.urls")),
    path("api/v1/chatbot/", include("apps.chatbot.urls")),
    path("api/v1/reviews/", include("apps.reviews.urls")),
    path("api/v1/wishlist/", include("apps.wishlist.urls")),
    path("api/v1/analytics/", include("apps.analytics.urls")),
]
