import uuid

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import User

client = TestClient(app)


def _unique_email() -> str:
    return f"user-{uuid.uuid4().hex[:12]}@example.com"


def _signup(email: str, password: str = "correct horse battery staple"):
    return client.post("/api/auth/signup", json={"email": email, "password": password})


def test_signup_creates_a_user_and_returns_a_token():
    response = _signup(_unique_email())
    assert response.status_code == 200
    body = response.json()
    assert "token" in body and body["token"]
    assert body["user"]["email"]


def test_signup_hashes_the_password_rather_than_storing_it_in_plaintext():
    email = _unique_email()
    _signup(email, "correct horse battery staple")

    with SessionLocal() as session:
        user = session.query(User).filter(User.email == email).first()
        assert user is not None
        assert user.password_hash != "correct horse battery staple"
        assert user.password_hash.startswith("$2b$")  # bcrypt hash prefix


def test_signup_rejects_a_duplicate_email():
    email = _unique_email()
    assert _signup(email).status_code == 200
    response = _signup(email)
    assert response.status_code == 409


def test_signup_rejects_a_short_password():
    response = _signup(_unique_email(), "short")
    assert response.status_code == 422


def test_signup_rejects_an_invalid_email():
    response = client.post(
        "/api/auth/signup", json={"email": "not-an-email", "password": "long-enough-password"}
    )
    assert response.status_code == 422


def test_login_with_correct_credentials_returns_a_token():
    email = _unique_email()
    _signup(email, "correct horse battery staple")

    response = client.post(
        "/api/auth/login", json={"email": email, "password": "correct horse battery staple"}
    )
    assert response.status_code == 200
    assert response.json()["user"]["email"] == email


def test_login_with_wrong_password_is_rejected():
    email = _unique_email()
    _signup(email, "correct horse battery staple")

    response = client.post(
        "/api/auth/login", json={"email": email, "password": "totally-wrong-password"}
    )
    assert response.status_code == 401


def test_login_with_unknown_email_is_rejected():
    response = client.post(
        "/api/auth/login",
        json={"email": _unique_email(), "password": "correct horse battery staple"},
    )
    assert response.status_code == 401


def test_me_returns_the_current_user_with_a_valid_token():
    email = _unique_email()
    token = _signup(email).json()["token"]

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert response.json()["email"] == email


def test_me_rejects_a_missing_token():
    assert client.get("/api/auth/me").status_code == 401


def test_me_rejects_a_garbage_token():
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-real-token"})
    assert response.status_code == 401
