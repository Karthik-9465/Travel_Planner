import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from rest_framework.test import APIClient

User = get_user_model()


@pytest.mark.django_db
def test_register_login_refresh_logout_and_protected_route():
    client = APIClient()

    # Protected route rejects unauthenticated access
    assert client.get("/api/v1/trips/").status_code == 401

    # Register
    resp = client.post(
        "/api/v1/auth/register/",
        {
            "email": "Alice@Example.com",
            "username": "alice_travel",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
            "full_name": "Alice Walker",
        },
        format="json",
    )
    assert resp.status_code == 201
    assert resp.data["user"]["email"] == "alice@example.com"
    assert "access" in resp.data and "refresh" in resp.data
    assert len(mail.outbox) == 1

    # Duplicate email rejected
    dup = client.post(
        "/api/v1/auth/register/",
        {
            "email": "alice@example.com",
            "username": "alice2",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
        },
        format="json",
    )
    assert dup.status_code == 400

    # Password mismatch rejected
    mismatch = client.post(
        "/api/v1/auth/register/",
        {
            "email": "bob@example.com",
            "username": "bob",
            "password": "StrongPassword123!",
            "confirm_password": "WrongPassword123!",
        },
        format="json",
    )
    assert mismatch.status_code == 400

    # Login
    login = client.post(
        "/api/v1/auth/login/",
        {"email": "alice@example.com", "password": "StrongPassword123!"},
        format="json",
    )
    assert login.status_code == 200
    access = login.data["access"]
    refresh = login.data["refresh"]

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    me = client.get("/api/v1/auth/me/")
    assert me.status_code == 200
    assert me.data["email"] == "alice@example.com"

    # Refresh token rotation
    ref_resp = client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
    assert ref_resp.status_code == 200
    new_refresh = ref_resp.data["refresh"]

    # Logout blacklists rotated refresh token
    logout = client.post("/api/v1/auth/logout/", {"refresh": new_refresh}, format="json")
    assert logout.status_code == 200

    # Reusing blacklisted refresh fails
    reuse = client.post("/api/v1/auth/refresh/", {"refresh": new_refresh}, format="json")
    assert reuse.status_code == 401


@pytest.mark.django_db
def test_email_verification_and_password_reset_flow():
    client = APIClient()
    reg = client.post(
        "/api/v1/auth/register/",
        {
            "email": "resetuser@example.com",
            "username": "resetuser",
            "password": "InitialPassword123!",
            "confirm_password": "InitialPassword123!",
        },
        format="json",
    )
    assert reg.status_code == 201
    user = User.objects.get(email="resetuser@example.com")
    assert user.is_email_verified is False

    verify = client.post(
        "/api/v1/auth/verify-email/",
        {"token": str(user.email_verification_token)},
        format="json",
    )
    assert verify.status_code == 200
    user.refresh_from_db()
    assert user.is_email_verified is True

    # Request password reset
    reset_req = client.post(
        "/api/v1/auth/password-reset/",
        {"email": "resetuser@example.com"},
        format="json",
    )
    assert reset_req.status_code == 200
    email_body = mail.outbox[-1].body
    assert "uid=" in email_body and "token=" in email_body

    query_part = email_body.split("?", 1)[1]
    params = dict(item.split("=", 1) for item in query_part.split("&"))

    confirm = client.post(
        "/api/v1/auth/password-reset/confirm/",
        {
            "uid": params["uid"],
            "token": params["token"],
            "new_password": "UpdatedPassword456!",
        },
        format="json",
    )
    assert confirm.status_code == 200

    # New password works
    login = client.post(
        "/api/v1/auth/login/",
        {"email": "resetuser@example.com", "password": "UpdatedPassword456!"},
        format="json",
    )
    assert login.status_code == 200
