from django.urls import path
from .views import OnboardingCompleteView, TravelPreferenceView, UserProfileView

urlpatterns = [
    path("me/", UserProfileView.as_view(), name="profile-me"),
    path("preferences/", TravelPreferenceView.as_view(), name="profile-preferences"),
    path("onboarding/", OnboardingCompleteView.as_view(), name="profile-onboarding"),
]
