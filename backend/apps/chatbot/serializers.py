from rest_framework import serializers
from .models import ChatConversation, ChatMessage


class ChatMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatMessage
        fields = ("id", "role", "content", "metadata_json", "status", "created_at")
        read_only_fields = ("id", "role", "metadata_json", "status", "created_at")


class ChatConversationSerializer(serializers.ModelSerializer):
    messages = ChatMessageSerializer(many=True, read_only=True)
    trip_title = serializers.CharField(source="trip.title", read_only=True)

    class Meta:
        model = ChatConversation
        fields = ("id", "trip", "trip_title", "title", "messages", "created_at", "updated_at")
        read_only_fields = ("id", "created_at", "updated_at")


class SendMessageInputSerializer(serializers.Serializer):
    content = serializers.CharField(min_length=1, max_length=2500)
