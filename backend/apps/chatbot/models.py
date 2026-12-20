from django.conf import settings
from django.db import models
from apps.trips.models import Trip
from common.models import TimeStampedModel


class ChatConversation(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="chat_conversations")
    trip = models.ForeignKey(Trip, on_delete=models.SET_NULL, null=True, blank=True, related_name="chat_conversations")
    title = models.CharField(max_length=160, default="Travel Assistant Chat")

    class Meta:
        db_table = "chatbot_chatconversation"
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"Chat({self.user_id}: {self.title})"


class ChatMessage(TimeStampedModel):
    ROLE_CHOICES = [
        ("user", "User"),
        ("assistant", "Assistant"),
    ]
    STATUS_CHOICES = [
        ("completed", "Completed"),
        ("failed", "Failed"),
    ]
    conversation = models.ForeignKey(ChatConversation, on_delete=models.CASCADE, related_name="messages")
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    content = models.TextField()
    metadata_json = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="completed")

    class Meta:
        db_table = "chatbot_chatmessage"
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return f"{self.role} msg #{self.id}"
