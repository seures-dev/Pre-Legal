from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_reports_api_and_database_ok():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"api": "ok", "database": "ok"}


def test_catalog_lists_the_mutual_nda_template():
    response = client.get("/api/catalog")
    assert response.status_code == 200
    template_ids = [t["id"] for t in response.json()["templates"]]
    assert "mutual-nda" in template_ids


def test_get_template_returns_markdown_with_tokens_for_every_variable():
    response = client.get("/api/templates/mutual-nda")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == "mutual-nda"
    for variable in body["template"]["variables"]:
        assert f"{{{{{variable['id']}}}}}" in body["markdown"]


def test_get_template_404s_for_an_unknown_template_id():
    response = client.get("/api/templates/does-not-exist")
    assert response.status_code == 404
