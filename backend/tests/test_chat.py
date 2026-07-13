import json
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


class FakeResponse:
    def __init__(self, status_code: int, payload: dict | None = None, text: str = ""):
        self.status_code = status_code
        self._payload = payload
        self.text = text

    def json(self) -> dict:
        return self._payload


def _request(known_fields: dict[str, str] | None = None):
    return client.post(
        "/api/chat",
        json={
            "template_id": "mutual-nda",
            "messages": [{"role": "user", "content": "Hi"}],
            "known_fields": known_fields or {},
        },
    )


def test_chat_returns_503_when_api_key_is_not_configured(monkeypatch):
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    response = _request()
    assert response.status_code == 503


def test_chat_404s_for_an_unknown_template(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    response = client.post(
        "/api/chat",
        json={"template_id": "does-not-exist", "messages": [], "known_fields": {}},
    )
    assert response.status_code == 404


def test_chat_parses_structured_json_reply(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    openrouter_payload = {
        "choices": [
            {
                "message": {
                    "content": json.dumps(
                        {
                            "assistant_reply": "What's the effective date?",
                            "extracted_fields": {"company_1": "Acme"},
                        }
                    )
                }
            }
        ]
    }
    with patch(
        "httpx.AsyncClient.post",
        new=AsyncMock(return_value=FakeResponse(200, openrouter_payload)),
    ):
        response = _request()

    assert response.status_code == 200
    body = response.json()
    assert body["assistant_reply"] == "What's the effective date?"
    assert body["extracted_fields"] == {"company_1": "Acme"}


def test_chat_falls_back_to_raw_text_when_model_ignores_the_schema(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    openrouter_payload = {
        "choices": [{"message": {"content": "Sure, what's your company name?"}}]
    }
    with patch(
        "httpx.AsyncClient.post",
        new=AsyncMock(return_value=FakeResponse(200, openrouter_payload)),
    ):
        response = _request()

    assert response.status_code == 200
    body = response.json()
    assert body["assistant_reply"] == "Sure, what's your company name?"
    assert body["extracted_fields"] == {}


def test_chat_returns_502_when_openrouter_errors(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    with patch(
        "httpx.AsyncClient.post",
        new=AsyncMock(return_value=FakeResponse(500, text="internal error")),
    ):
        response = _request()

    assert response.status_code == 502
