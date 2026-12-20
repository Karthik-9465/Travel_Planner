from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import IsOwnerOrAdmin
from common.throttling import ChatbotRateThrottle
from .models import ChatConversation, ChatMessage
from .serializers import (
    ChatConversationSerializer,
    ChatMessageSerializer,
    SendMessageInputSerializer,
)
from .services import TravelAssistantService


class ChatbotStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        configured = TravelAssistantService.is_configured()
        return Response(
            {
                "configured": configured,
                "message": (
                    "AI travel assistant is ready."
                    if configured
                    else "LLM_API_KEY is not configured. Conversations are stored, and live AI replies will activate once configured."
                ),
            }
        )


class ChatConversationViewSet(viewsets.ModelViewSet):
    serializer_class = ChatConversationSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrAdmin]

    def get_queryset(self):
        return ChatConversation.objects.filter(user=self.request.user).select_related("trip").prefetch_related("messages")

    def perform_create(self, serializer):
        trip = serializer.validated_data.get("trip")
        if trip and trip.user_id != self.request.user.id:
            raise ValidationError({"trip": "You can only attach your own trips to a conversation."})
        title = serializer.validated_data.get("title") or (f"Planning: {trip.title}" if trip else "Travel Assistant Chat")
        serializer.save(user=self.request.user, title=title)

    @action(detail=True, methods=["post"], throttle_classes=[ChatbotRateThrottle])
    def messages(self, request, pk=None):
        conversation = self.get_object()
        input_ser = SendMessageInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)
        content = input_ser.validated_data["content"].strip()

        user_msg = ChatMessage.objects.create(
            conversation=conversation,
            role="user",
            content=content,
            status="completed",
        )
        if conversation.title == "Travel Assistant Chat" and conversation.messages.count() <= 1:
            conversation.title = content[:60]
            conversation.save(update_fields=["title"])

        assistant_msg, err, http_code = TravelAssistantService.generate_reply(request.user, conversation, content)
        if err:
            return Response(
                {
                    "configured": TravelAssistantService.is_configured(),
                    "user_message": ChatMessageSerializer(user_msg).data,
                    "assistant_message": None,
                    "error": err,
                },
                status=http_code,
            )

        return Response(
            {
                "configured": True,
                "user_message": ChatMessageSerializer(user_msg).data,
                "assistant_message": ChatMessageSerializer(assistant_msg).data,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], throttle_classes=[ChatbotRateThrottle])
    def retry(self, request, pk=None):
        conversation = self.get_object()
        last_user_msg = conversation.messages.filter(role="user").order_by("-created_at", "-id").first()
        if not last_user_msg:
            return Response({"detail": "No user message found to retry."}, status=status.HTTP_400_BAD_REQUEST)

        assistant_msg, err, http_code = TravelAssistantService.generate_reply(
            request.user, conversation, last_user_msg.content
        )
        if err:
            return Response(
                {
                    "configured": TravelAssistantService.is_configured(),
                    "user_message": ChatMessageSerializer(last_user_msg).data,
                    "assistant_message": None,
                    "error": err,
                },
                status=http_code,
            )
        return Response(
            {
                "configured": True,
                "user_message": ChatMessageSerializer(last_user_msg).data,
                "assistant_message": ChatMessageSerializer(assistant_msg).data,
            }
        )
