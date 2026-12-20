from django.db import transaction
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import TravelPreference, UserProfile
from .serializers import TravelPreferenceSerializer, UserProfileSerializer


class UserProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        return Response(UserProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        serializer = UserProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class TravelPreferenceView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        prefs, _ = TravelPreference.objects.get_or_create(user=request.user)
        return Response(TravelPreferenceSerializer(prefs).data)

    def put(self, request):
        prefs, _ = TravelPreference.objects.get_or_create(user=request.user)
        serializer = TravelPreferenceSerializer(prefs, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def patch(self, request):
        prefs, _ = TravelPreference.objects.get_or_create(user=request.user)
        serializer = TravelPreferenceSerializer(prefs, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class OnboardingCompleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        prefs, _ = TravelPreference.objects.get_or_create(user=request.user)

        pref_serializer = TravelPreferenceSerializer(prefs, data=request.data, partial=True)
        pref_serializer.is_valid(raise_exception=True)

        profile_payload = {"onboarding_completed": True}
        for field in ("preferred_currency", "country", "full_name"):
            if field in request.data:
                profile_payload[field] = request.data[field]

        profile_serializer = UserProfileSerializer(profile, data=profile_payload, partial=True)
        profile_serializer.is_valid(raise_exception=True)

        pref_serializer.save()
        profile_serializer.save()

        return Response(
            {
                "profile": profile_serializer.data,
                "preferences": pref_serializer.data,
            },
            status=status.HTTP_200_OK,
        )
