from django.urls import path
from .views import DestinationWeatherView

urlpatterns = [
    path("destination/<slug:slug>/", DestinationWeatherView.as_view(), name="destination-weather"),
]
