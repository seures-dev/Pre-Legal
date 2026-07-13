import json
from unittest.mock import AsyncMock, patch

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


def _mock_openrouter(assistant_reply: str, template_id: str | None, extracted_fields=None):
    payload = {
        "choices": [
            {
                "message": {
                    "content": json.dumps(
                        {
                            "assistant_reply": assistant_reply,
                            "template_id": template_id,
                            "extracted_fields": extracted_fields or {},
                        }
                    )
                }
            }
        ]
    }
    return AsyncMock(return_value=FakeResponse(200, payload))


def _request(template_id: str | None, known_fields: dict[str, str] | None = None):
    return client.post(
        "/api/chat",
        json={
            "template_id": template_id,
            "messages": [{"role": "user", "content": "Hi"}],
            "known_fields": known_fields or {},
        },
    )


def test_chat_returns_503_when_api_key_is_not_configured(monkeypatch):
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    response = _request("mutual-nda")
    assert response.status_code == 503


def test_chat_404s_for_an_unknown_template(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    response = _request("does-not-exist")
    assert response.status_code == 404


def test_chat_parses_structured_json_reply(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    with patch(
        "httpx.AsyncClient.post",
        new=_mock_openrouter(
            "What's the effective date?", "mutual-nda", {"company_1": "Acme"}
        ),
    ):
        response = _request("mutual-nda")

    assert response.status_code == 200
    body = response.json()
    assert body["assistant_reply"] == "What's the effective date?"
    assert body["template_id"] == "mutual-nda"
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
        response = _request("mutual-nda")

    assert response.status_code == 200
    body = response.json()
    assert body["assistant_reply"] == "Sure, what's your company name?"
    assert body["template_id"] == "mutual-nda"
    assert body["extracted_fields"] == {}


def test_chat_returns_502_when_openrouter_errors(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    with patch(
        "httpx.AsyncClient.post",
        new=AsyncMock(return_value=FakeResponse(500, text="internal error")),
    ):
        response = _request("mutual-nda")

    assert response.status_code == 502


class TestRouting:
    def test_greets_and_asks_which_document_when_no_template_is_selected(self, monkeypatch):
        monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
        with patch(
            "httpx.AsyncClient.post",
            new=_mock_openrouter("Which document would you like?", None),
        ):
            response = _request(None)

        assert response.status_code == 200
        body = response.json()
        assert body["template_id"] is None
        assert body["extracted_fields"] == {}

    def test_routing_system_prompt_lists_every_catalog_template(self, monkeypatch):
        monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
        mock_post = _mock_openrouter("Which document would you like?", None)
        with patch("httpx.AsyncClient.post", new=mock_post):
            _request(None)

        sent_payload = mock_post.call_args.kwargs["json"]
        system_message = sent_payload["messages"][0]["content"]
        assert "mutual-nda" in system_message
        assert "design-partner-agreement" in system_message

    def test_resolves_to_the_chosen_template_once_the_model_decides(self, monkeypatch):
        monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
        with patch(
            "httpx.AsyncClient.post",
            new=_mock_openrouter("Great, let's fill out an NDA.", "mutual-nda"),
        ):
            response = _request(None)

        assert response.json()["template_id"] == "mutual-nda"

    def test_ignores_a_hallucinated_template_id_not_in_the_catalog(self, monkeypatch):
        monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
        with patch(
            "httpx.AsyncClient.post",
            new=_mock_openrouter("Sure!", "made-up-template-id"),
        ):
            response = _request(None)

        assert response.status_code == 200
        assert response.json()["template_id"] is None

    def test_declines_and_keeps_routing_for_an_unsupported_request(self, monkeypatch):
        monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
        with patch(
            "httpx.AsyncClient.post",
            new=_mock_openrouter(
                "We don't have a lease agreement, but I can help with an NDA "
                "or a Design Partner Agreement instead.",
                None,
            ),
        ):
            response = _request(None)

        body = response.json()
        assert body["template_id"] is None
        assert "NDA" in body["assistant_reply"] or "Design Partner" in body["assistant_reply"]
