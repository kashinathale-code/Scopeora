from fastapi.testclient import TestClient

from app.api.v1 import get_gemini_adapter
from app.core.config import Settings, get_settings
from app.main import app, create_app
from app.services.gemini_adapter import GeminiProviderAdapter

client = TestClient(app)


def test_health_endpoint_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "Scopeora API"
    assert "timestamp" in data
    assert data["engines"]["evidence_validator"] == "active"
    assert data["engines"]["risk_engine"] == "active"
    assert data["engines"]["mismatch_engine"] == "active"
    assert data["engines"]["brief_engine"] == "active"


def test_cors_allows_local_vite_frontend(monkeypatch) -> None:
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    get_settings.cache_clear()
    try:
        local_client = TestClient(create_app())
        response = local_client.options(
            "/health",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert response.status_code == 200
        assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
    finally:
        monkeypatch.delenv("CORS_ORIGINS", raising=False)
        get_settings.cache_clear()


def test_v1_endpoints_are_registered_and_honest() -> None:
    app.dependency_overrides[get_gemini_adapter] = lambda: GeminiProviderAdapter(
        Settings(gemini_api_key="")
    )
    try:
        analyze_resp = client.post(
            "/api/v1/analyze",
            json={
                "project_id": "proj-1",
                "project_title": "Test Project",
                "client_messages": "We need a web dashboard.",
            },
        )
        assert analyze_resp.status_code == 503
        assert analyze_resp.json()["error_code"] == "gemini_not_configured"
    finally:
        app.dependency_overrides.clear()

    risk_resp = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "proj-1", "questions": []},
    )
    assert risk_resp.status_code == 200
    assert risk_resp.json()["total_hours_at_risk"] == 0.0

    brief_resp = client.post(
        "/api/v1/brief/generate",
        json={"project_id": "proj-1", "project_title": "Test Project"},
    )
    assert brief_resp.status_code == 200
    assert brief_resp.json()["project_overview"]["project_name"] == "Test Project"
    assert brief_resp.json()["budget_and_timeline"]["budget"] == "To be confirmed"
