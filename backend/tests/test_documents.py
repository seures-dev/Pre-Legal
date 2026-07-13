import uuid

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _new_user_token() -> str:
    email = f"user-{uuid.uuid4().hex[:12]}@example.com"
    response = client.post(
        "/api/auth/signup", json={"email": email, "password": "correct horse battery staple"}
    )
    return response.json()["token"]


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_documents_endpoints_require_authentication():
    assert client.get("/api/documents").status_code == 401
    assert client.post("/api/documents", json={}).status_code == 401


def test_a_new_user_has_no_saved_documents():
    token = _new_user_token()
    response = client.get("/api/documents", headers=_auth(token))
    assert response.status_code == 200
    assert response.json() == []


def test_saving_a_document_returns_its_values():
    token = _new_user_token()
    response = client.post(
        "/api/documents",
        headers=_auth(token),
        json={
            "template_id": "mutual-nda",
            "title": "Acme NDA",
            "values": {"company_1": "Acme"},
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["title"] == "Acme NDA"
    assert body["values"] == {"company_1": "Acme"}


def test_saved_documents_appear_in_the_list():
    token = _new_user_token()
    client.post(
        "/api/documents",
        headers=_auth(token),
        json={"template_id": "mutual-nda", "title": "Acme NDA", "values": {}},
    )

    response = client.get("/api/documents", headers=_auth(token))
    titles = [doc["title"] for doc in response.json()]
    assert titles == ["Acme NDA"]


def test_get_document_by_id_returns_full_detail():
    token = _new_user_token()
    created = client.post(
        "/api/documents",
        headers=_auth(token),
        json={
            "template_id": "design-partner-agreement",
            "title": "Partner deal",
            "values": {"provider_company": "Bananas Inc."},
        },
    ).json()

    response = client.get(f"/api/documents/{created['id']}", headers=_auth(token))
    assert response.status_code == 200
    assert response.json()["values"] == {"provider_company": "Bananas Inc."}


def test_get_document_404s_for_an_unknown_id():
    token = _new_user_token()
    response = client.get("/api/documents/999999999", headers=_auth(token))
    assert response.status_code == 404


def test_a_user_cannot_read_another_users_document():
    owner_token = _new_user_token()
    other_token = _new_user_token()
    created = client.post(
        "/api/documents",
        headers=_auth(owner_token),
        json={"template_id": "mutual-nda", "title": "Private NDA", "values": {}},
    ).json()

    response = client.get(f"/api/documents/{created['id']}", headers=_auth(other_token))
    assert response.status_code == 404


def test_a_user_only_sees_their_own_documents_in_the_list():
    owner_token = _new_user_token()
    other_token = _new_user_token()
    client.post(
        "/api/documents",
        headers=_auth(owner_token),
        json={"template_id": "mutual-nda", "title": "Owner's NDA", "values": {}},
    )

    response = client.get("/api/documents", headers=_auth(other_token))
    assert response.json() == []
