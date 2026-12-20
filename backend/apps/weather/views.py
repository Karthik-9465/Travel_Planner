from django.shortcuts import get_object_or_404
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.destinations.models import Destination
from .services import WeatherService


class DestinationWeatherView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        destination = get_object_or_404(Destination, slug=slug, is_active=True)
        start_date = request.query_params.get("start_date")
        end_date = request.query_params.get("end_date")
        return Response(WeatherService.get_destination_weather(destination, start_date=start_date, end_date=end_date))
