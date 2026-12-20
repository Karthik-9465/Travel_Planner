
from unittest.mock import Mock, patch

from django.test import TestCase
from django.contrib.auth import get_user_model

from apps.chatbot.models import ChatConversation, ChatMessage
from apps.chatbot.services import TravelAssistantService


class ChatbotErrorHandlingTests(TestCase):

    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.user = User.objects.create_user(
            username="chatbot_error_test",
            email="chatbot_error_test@example.com",
            password="TestPassword123!"
        )

    def setUp(self):
        self.conversation = ChatConversation.objects.create(
            user=self.user,
            title="Error Handling Test"
        )

    def run_mock_test(self, mock_response):
        before = self.conversation.messages.filter(
            role="assistant"
        ).count()

        with patch(
            "apps.chatbot.services.requests.post",
            return_value=mock_response
        ):
            result = TravelAssistantService.generate_reply(
                self.user,
                self.conversation,
                "Test chatbot error handling"
            )

        after = self.conversation.messages.filter(
            role="assistant"
        ).count()

        assistant_msg, error, status_code = result

        return {
            "assistant_msg": assistant_msg,
            "error": error,
            "status_code": status_code,
            "before": before,
            "after": after,
        }

    @patch("apps.chatbot.services.settings.LLM_API_KEY", "test-key")
    def test_malformed_json(self):
        response = Mock()
        response.status_code = 200
        response.json.return_value = {
            "choices": [{
                "finish_reason": "stop",
                "message": {
                    "content": '{"reply": invalid json}'
                }
            }]
        }

        result = self.run_mock_test(response)

        self.assertEqual(result["status_code"], 502)
        self.assertIsNone(result["assistant_msg"])
        self.assertIsNotNone(result["error"])
        self.assertEqual(result["before"], result["after"])

    @patch("apps.chatbot.services.settings.LLM_API_KEY", "test-key")
    def test_empty_response(self):
        response = Mock()
        response.status_code = 200
        response.json.return_value = {
            "choices": [{
                "finish_reason": "stop",
                "message": {
                    "content": ""
                }
            }]
        }

        result = self.run_mock_test(response)

        self.assertEqual(result["status_code"], 502)
        self.assertIsNone(result["assistant_msg"])
        self.assertIsNotNone(result["error"])
        self.assertEqual(result["before"], result["after"])

    @patch("apps.chatbot.services.settings.LLM_API_KEY", "test-key")
    def test_provider_http_error(self):
        response = Mock()
        response.status_code = 503

        result = self.run_mock_test(response)

        self.assertEqual(result["status_code"], 502)
        self.assertIsNone(result["assistant_msg"])
        self.assertIsNotNone(result["error"])
        self.assertEqual(result["before"], result["after"])

    @patch("apps.chatbot.services.settings.LLM_API_KEY", "test-key")
    @patch(
        "apps.chatbot.services.requests.post",
        side_effect=__import__(
            "requests"
        ).Timeout("Simulated timeout")
    )
    def test_provider_timeout(self, mock_post):
        before = self.conversation.messages.filter(
            role="assistant"
        ).count()

        result = TravelAssistantService.generate_reply(
            self.user,
            self.conversation,
            "Test timeout"
        )

        after = self.conversation.messages.filter(
            role="assistant"
        ).count()

        assistant_msg, error, status_code = result

        self.assertEqual(status_code, 504)
        self.assertIsNone(assistant_msg)
        self.assertIsNotNone(error)
        self.assertEqual(before, after)


if __name__ == "__main__":
    import unittest
    unittest.main()
