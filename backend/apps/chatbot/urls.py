from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import ChatbotStatusView, ChatConversationViewSet

router = DefaultRouter()
router.register("conversations", ChatConversationViewSet, basename="chat-conversation")

urlpatterns = [
    path("status/", ChatbotStatusView.as_view(), name="chatbot-status"),
    path("", include(router.urls)),
]
