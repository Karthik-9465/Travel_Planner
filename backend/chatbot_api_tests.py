
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.chatbot.models import ChatConversation, ChatMessage


BASE_URL = "/api/v1/chatbot/"


class ChatbotAPITests(TestCase):

    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.user = User.objects.create_user(
            username="chatbot_api_test",
            email="chatbot_api_test@example.com",
            password="TestPassword123!"
        )
        cls.other_user = User.objects.create_user(
            username="chatbot_other_test",
            email="chatbot_other_test@example.com",
            password="TestPassword123!"
        )

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

        self.conversation = ChatConversation.objects.create(
            user=self.user,
            title="API Test Conversation"
        )

    def create_mock_reply(self, user, conversation, content):
        assistant_msg = ChatMessage.objects.create(
            conversation=conversation,
            role="assistant",
            content="This is a mocked AI travel response.",
            status="completed"
        )
        return assistant_msg, None, 200

    # 1. Authentication tests

    def test_status_requires_authentication(self):
        self.client.force_authenticate(user=None)

        response = self.client.get(BASE_URL + "status/")

        self.assertIn(response.status_code, [401, 403])

    def test_conversation_list_requires_authentication(self):
        self.client.force_authenticate(user=None)

        response = self.client.get(BASE_URL + "conversations/")

        self.assertIn(response.status_code, [401, 403])

    # 2. Chatbot status

    def test_authenticated_status_endpoint(self):
        response = self.client.get(BASE_URL + "status/")

        self.assertEqual(response.status_code, 200)
        self.assertIn("configured", response.data)
        self.assertIn("message", response.data)

    # 3. Conversation CRUD

    def test_create_conversation(self):
        response = self.client.post(
            BASE_URL + "conversations/",
            {"title": "New API Test Chat"},
            format="json"
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(
            ChatConversation.objects.filter(
                user=self.user,
                title="New API Test Chat"
            ).exists()
        )

    def test_list_only_own_conversations(self):
        ChatConversation.objects.create(
            user=self.other_user,
            title="Private Other User Chat"
        )

        response = self.client.get(BASE_URL + "conversations/")

        self.assertEqual(response.status_code, 200)

        returned_ids = [
            item["id"] for item in response.data["results"]
        ] if isinstance(response.data, dict) and "results" in response.data else [
            item["id"] for item in response.data
        ]

        self.assertIn(self.conversation.id, returned_ids)

        other_conversation = ChatConversation.objects.get(
            user=self.other_user
        )
        self.assertNotIn(other_conversation.id, returned_ids)

    def test_retrieve_own_conversation(self):
        response = self.client.get(
            f"{BASE_URL}conversations/{self.conversation.id}/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"], self.conversation.id)
        self.assertIn("messages", response.data)

    def test_cannot_retrieve_another_users_conversation(self):
        other_conversation = ChatConversation.objects.create(
            user=self.other_user,
            title="Private Conversation"
        )

        response = self.client.get(
            f"{BASE_URL}conversations/{other_conversation.id}/"
        )

        self.assertEqual(response.status_code, 404)

    # 4. Message validation

    def test_reject_empty_message(self):
        response = self.client.post(
            f"{BASE_URL}conversations/{self.conversation.id}/messages/",
            {"content": ""},
            format="json"
        )

        self.assertEqual(response.status_code, 400)

    def test_reject_message_exceeding_2500_characters(self):
        response = self.client.post(
            f"{BASE_URL}conversations/{self.conversation.id}/messages/",
            {"content": "A" * 2501},
            format="json"
        )

        self.assertEqual(response.status_code, 400)

    def test_reject_whitespace_only_message(self):
        response = self.client.post(
            f"{BASE_URL}conversations/{self.conversation.id}/messages/",
            {"content": "     "},
            format="json"
        )

        self.assertEqual(response.status_code, 400)

    # 5. Message sending and persistence

    @patch(
        "apps.chatbot.views.TravelAssistantService.generate_reply"
    )
    def test_send_message_and_save_both_messages(self, mock_generate):
        mock_generate.side_effect = self.create_mock_reply

        response = self.client.post(
            f"{BASE_URL}conversations/{self.conversation.id}/messages/",
            {"content": "Plan a 3-day trip to Munnar."},
            format="json"
        )

        self.assertEqual(response.status_code, 201)
        self.assertIsNotNone(response.data["user_message"])
        self.assertIsNotNone(response.data["assistant_message"])

        messages = self.conversation.messages.order_by("id")

        self.assertEqual(messages.count(), 2)
        self.assertEqual(messages[0].role, "user")
        self.assertEqual(messages[1].role, "assistant")

        mock_generate.assert_called_once()

    # 6. Retry

    def test_retry_without_previous_user_message(self):
        response = self.client.post(
            f"{BASE_URL}conversations/{self.conversation.id}/retry/",
            {},
            format="json"
        )

        self.assertEqual(response.status_code, 400)

    @patch(
        "apps.chatbot.views.TravelAssistantService.generate_reply"
    )
    def test_retry_last_user_message(self, mock_generate):
        ChatMessage.objects.create(
            conversation=self.conversation,
            role="user",
            content="Plan a trip to Hyderabad.",
            status="completed"
        )

        mock_generate.side_effect = self.create_mock_reply

        response = self.client.post(
            f"{BASE_URL}conversations/{self.conversation.id}/retry/",
            {},
            format="json"
        )

        self.assertEqual(response.status_code, 200)
        self.assertIsNotNone(response.data["user_message"])
        self.assertIsNotNone(response.data["assistant_message"])
        mock_generate.assert_called_once()


if __name__ == "__main__":
    import unittest
    unittest.main()
