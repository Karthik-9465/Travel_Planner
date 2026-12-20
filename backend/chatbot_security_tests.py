
from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from apps.chatbot.models import ChatConversation, ChatMessage
from apps.destinations.models import Destination
from apps.trips.models import Trip


BASE_URL = "/api/v1/chatbot/"


class ChatbotSecurityTests(TestCase):

    @classmethod
    def setUpTestData(cls):
        User = get_user_model()

        cls.user = User.objects.create_user(
            username="security_user",
            email="security@example.com",
            password="TestPassword123!"
        )

        cls.other_user = User.objects.create_user(
            username="security_other",
            email="other@example.com",
            password="TestPassword123!"
        )

        cls.staff_user = User.objects.create_user(
            username="security_staff",
            email="staff@example.com",
            password="TestPassword123!",
            is_staff=True
        )

        cls.destination = Destination.objects.create(
            name="Security Test Destination",
            slug="security-test-destination",
            country="India",
            description="Destination for security testing.",
            image_url="https://example.com/destination.jpg",
            estimated_daily_budget="1000.00",
            currency="INR",
            latitude="10.000000",
            longitude="76.000000"
        )

        cls.own_trip = Trip.objects.create(
            user=cls.user,
            title="My Test Trip",
            starting_location="Hyderabad",
            destination=cls.destination,
            departure_date=date.today() + timedelta(days=10),
            return_date=date.today() + timedelta(days=12),
            travelers_count=2,
            travel_type="couple",
            total_budget="10000.00",
            currency="INR"
        )

        cls.other_trip = Trip.objects.create(
            user=cls.other_user,
            title="Other User Trip",
            starting_location="Bangalore",
            destination=cls.destination,
            departure_date=date.today() + timedelta(days=15),
            return_date=date.today() + timedelta(days=17),
            travelers_count=1,
            travel_type="couple",
            total_budget="5000.00",
            currency="INR"
        )

    def setUp(self):
        cache.clear()

        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

        self.conversation = ChatConversation.objects.create(
            user=self.user,
            title="My Private Conversation"
        )

    def tearDown(self):
        cache.clear()

    def mock_reply(self, user, conversation, content):
        assistant_msg = ChatMessage.objects.create(
            conversation=conversation,
            role="assistant",
            content="Mocked security test response.",
            status="completed"
        )

        return assistant_msg, None, 200

    # --------------------------------------------------
    # TEST 1: Another user cannot retrieve a conversation
    # --------------------------------------------------

    def test_other_user_cannot_retrieve_conversation(self):
        self.client.force_authenticate(user=self.other_user)

        response = self.client.get(
            f"{BASE_URL}conversations/{self.conversation.id}/"
        )

        self.assertEqual(response.status_code, 404)

    # --------------------------------------------------
    # TEST 2: Another user cannot delete a conversation
    # --------------------------------------------------

    def test_other_user_cannot_delete_conversation(self):
        self.client.force_authenticate(user=self.other_user)

        response = self.client.delete(
            f"{BASE_URL}conversations/{self.conversation.id}/"
        )

        self.assertEqual(response.status_code, 404)

        self.assertTrue(
            ChatConversation.objects.filter(
                id=self.conversation.id,
                user=self.user
            ).exists()
        )

    # --------------------------------------------------
    # TEST 3: Another user cannot update a conversation
    # --------------------------------------------------

    def test_other_user_cannot_update_conversation(self):
        self.client.force_authenticate(user=self.other_user)

        response = self.client.patch(
            f"{BASE_URL}conversations/{self.conversation.id}/",
            {"title": "Unauthorized Updated Title"},
            format="json"
        )

        self.assertEqual(response.status_code, 404)

        self.conversation.refresh_from_db()

        self.assertEqual(
            self.conversation.title,
            "My Private Conversation"
        )

    # --------------------------------------------------
    # TEST 4: Staff cannot access another user's conversation
    # --------------------------------------------------

    def test_staff_cannot_access_another_users_conversation(self):
        self.client.force_authenticate(user=self.staff_user)

        response = self.client.get(
            f"{BASE_URL}conversations/{self.conversation.id}/"
        )

        self.assertEqual(response.status_code, 404)

    # --------------------------------------------------
    # TEST 5: User can attach their own trip
    # --------------------------------------------------

    def test_user_can_attach_own_trip(self):
        response = self.client.post(
            f"{BASE_URL}conversations/",
            {
                "trip": self.own_trip.id,
                "title": "My Trip Conversation"
            },
            format="json"
        )

        self.assertEqual(response.status_code, 201)

        self.assertTrue(
            ChatConversation.objects.filter(
                user=self.user,
                trip=self.own_trip
            ).exists()
        )

    # --------------------------------------------------
    # TEST 6: User cannot attach another user's trip
    # --------------------------------------------------

    def test_user_cannot_attach_another_users_trip(self):
        response = self.client.post(
            f"{BASE_URL}conversations/",
            {
                "trip": self.other_trip.id,
                "title": "Unauthorized Trip Conversation"
            },
            format="json"
        )

        self.assertEqual(response.status_code, 400)

        self.assertFalse(
            ChatConversation.objects.filter(
                user=self.user,
                trip=self.other_trip
            ).exists()
        )

    # --------------------------------------------------
    # TEST 7: API must not expose private user fields
    # --------------------------------------------------

    def test_conversation_response_does_not_expose_private_fields(self):
        response = self.client.get(
            f"{BASE_URL}conversations/{self.conversation.id}/"
        )

        self.assertEqual(response.status_code, 200)

        forbidden_fields = {
            "password",
            "email",
            "is_staff",
            "is_superuser"
        }

        self.assertTrue(
            forbidden_fields.isdisjoint(response.data.keys())
        )

    # --------------------------------------------------
    # TEST 8: Chatbot rate limiting
    # --------------------------------------------------

    @patch.dict(
        "common.throttling.ChatbotRateThrottle.THROTTLE_RATES",
        {"chatbot": "2/minute"}
    )
    @patch(
        "apps.chatbot.views.TravelAssistantService.generate_reply"
    )
    def test_chatbot_rate_limit_is_enforced(self, mock_generate):

        cache.clear()

        mock_generate.side_effect = self.mock_reply

        url = (
            f"{BASE_URL}conversations/"
            f"{self.conversation.id}/messages/"
        )

        # First request
        first = self.client.post(
            url,
            {"content": "First test message"},
            format="json"
        )

        # Second request
        second = self.client.post(
            url,
            {"content": "Second test message"},
            format="json"
        )

        # Third request should be rejected
        third = self.client.post(
            url,
            {"content": "Third test message"},
            format="json"
        )

        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertEqual(third.status_code, 429)

        # AI service should execute only twice
        self.assertEqual(mock_generate.call_count, 2)


if __name__ == "__main__":
    import unittest
    unittest.main()
