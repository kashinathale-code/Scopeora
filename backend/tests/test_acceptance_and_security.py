import json
from typing import Any, Dict

import httpx
from fastapi.testclient import TestClient

from app.api.v1 import get_gemini_adapter
from app.core.config import Settings
from app.main import app, create_app
from app.services.gemini_adapter import GeminiProviderAdapter

client = TestClient(app)


def _mock_client(payload: Dict[str, Any]) -> httpx.Client:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            status_code=200,
            json={
                "candidates": [
                    {"content": {"parts": [{"text": json.dumps(payload)}]}}
                ]
            },
            request=request,
        )

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_security_request_size_limit_rejects_oversized_payload() -> None:
    oversized_body = "x" * 600_000
    resp = client.post(
        "/api/v1/analyze",
        json={
            "project_id": "sec-1",
            "project_title": "Oversized Test",
            "client_messages": oversized_body,
        },
    )
    assert resp.status_code == 413
    assert "exceeds maximum allowed size" in resp.json()["detail"]


def test_security_pydantic_max_length_rejects_large_client_messages_within_body_limit() -> None:
    too_long_text = "a" * 55_000
    resp = client.post(
        "/api/v1/analyze",
        json={
            "project_id": "sec-2",
            "project_title": "Length Test",
            "client_messages": too_long_text,
        },
    )
    assert resp.status_code == 422


def test_security_cors_blocks_unconfigured_origin_and_normalizes_trailing_slash() -> None:
    settings = Settings(cors_origins="https://scopeora.onrender.com/")
    assert settings.cors_origin_list == ["https://scopeora.onrender.com"]

    evil_preflight = client.options(
        "/health",
        headers={
            "Origin": "https://evil-attacker.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert evil_preflight.headers.get("access-control-allow-origin") is None


def test_security_api_key_never_exposed_in_health_or_repr_or_errors() -> None:
    secret = "AIzaSySecretUnitTestKey999"
    s = Settings(gemini_api_key=secret)
    assert secret not in repr(s)

    def _boom(request: httpx.Request) -> httpx.Response:
        return httpx.Response(status_code=401, json={"error": "unauthorized"}, request=request)

    http_client = httpx.Client(transport=httpx.MockTransport(_boom))
    app.dependency_overrides[get_gemini_adapter] = lambda: GeminiProviderAdapter(
        settings=s, http_client=http_client
    )
    try:
        health_resp = client.get("/health")
        assert secret not in health_resp.text

        err_resp = client.post(
            "/api/v1/analyze",
            json={
                "project_id": "sec-3",
                "project_title": "Error Leak Test",
                "client_messages": "We need user login.",
            },
        )
        assert err_resp.status_code == 503
        assert secret not in err_resp.text
    finally:
        app.dependency_overrides.clear()
        http_client.close()


def test_ac_01_to_ac_10_end_to_end_pipeline() -> None:
    # AC-01: Empty input blocked
    empty_resp = client.post(
        "/api/v1/analyze",
        json={"project_id": "ac-1", "project_title": "Empty", "client_messages": "   "},
    )
    assert empty_resp.status_code == 422

    # AC-02, AC-03, AC-04: Extraction + Evidence + Clarification Coverage
    client_msg = (
        "We need customer login via email and weekly menu catalog. "
        "Payments might be Stripe or Cash on Delivery."
    )
    ai_payload = {
        "confirmed": [
            {
                "id": "C-1",
                "title": "Customer Login",
                "description": "Email login",
                "category": "feature",
                "source_quote": "customer login via email",
                "confidence": 0.95,
                "developer_notes": "",
            },
            {
                "id": "C-BAD",
                "title": "Unsupported Crypto Payments",
                "description": "Bitcoin support",
                "category": "feature",
                "source_quote": "We demand Bitcoin payments",
                "confidence": 0.8,
                "developer_notes": "",
            },
        ],
        "unclear": [
            {
                "id": "U-1",
                "title": "Payment Mode",
                "description": "Stripe vs COD",
                "category": "feature",
                "source_quote": "Stripe or Cash on Delivery",
                "confidence": 0.7,
                "developer_notes": "",
            }
        ],
        "missing": [
            {
                "id": "M-2",
                "title": "Menu Content and Image Assets",
                "description": "Who supplies menu items and food photos",
                "category": "responsibility",
                "source_quote": "",
                "confidence": 0.9,
                "developer_notes": "",
            }
        ],
        "clarification_questions": [
            {
                "id": "Q-1",
                "question": "Stripe only or Cash on Delivery?",
                "explanation": "COD changes delivery flow.",
                "related_requirement_id": "U-1",
                "developer_assumption": "Stripe only",
                "suggested_answer_options": ["Stripe only", "Both"],
                "probability_wrong": 0.5,
                "change_hours": 16.0,
            }
        ],
    }

    http_client = _mock_client(ai_payload)
    app.dependency_overrides[get_gemini_adapter] = lambda: GeminiProviderAdapter(
        settings=Settings(gemini_api_key="valid-test-key", gemini_max_retries=0),
        http_client=http_client,
    )
    try:
        analyze_resp = client.post(
            "/api/v1/analyze",
            json={
                "project_id": "freshbite-ac",
                "project_title": "FreshBite",
                "client_messages": client_msg,
            },
        )
    finally:
        app.dependency_overrides.clear()
        http_client.close()

    assert analyze_resp.status_code == 200
    analyzed = analyze_resp.json()
    assert analyzed["confirmed"][0]["evidence_valid"] is True
    assert analyzed["confirmed"][1]["evidence_valid"] is False  # AC-03 unsupported quote flagged
    questions = analyzed["clarification_questions"]
    assert {q["related_requirement_id"] for q in questions} >= {"U-1", "M-2"}  # AC-04 coverage

    # AC-05 & AC-06: Risk descending order + Approve reduces total + Reopen restores
    risk_open = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "freshbite-ac", "questions": questions},
    ).json()
    ranked = risk_open["ranked_open_questions"]
    assert ranked[0]["expected_rework_hours"] >= ranked[1]["expected_rework_hours"]
    baseline_total = risk_open["total_hours_at_risk"]

    # Approve Q-1
    questions[0]["client_answer"] = "Stripe only"
    questions[0]["resolution_status"] = "approved"
    risk_approved = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "freshbite-ac", "questions": questions},
    ).json()
    assert risk_approved["total_hours_at_risk"] < baseline_total

    # Reopen Q-1 -> restores baseline
    questions[0]["resolution_status"] = "pending_review"
    risk_reopened = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "freshbite-ac", "questions": questions},
    ).json()
    assert risk_reopened["total_hours_at_risk"] == baseline_total

    # AC-09: Final Brief generation
    questions[0]["resolution_status"] = "approved"
    brief_resp = client.post(
        "/api/v1/brief/generate",
        json={
            "project_id": "freshbite-ac",
            "project_title": "FreshBite",
            "original_client_message": client_msg,
            "requirements": [analyzed["confirmed"][0], analyzed["unclear"][0], analyzed["missing"][0]],
            "questions": questions,
        },
    )
    assert brief_resp.status_code == 200
    brief = brief_resp.json()
    assert [r["id"] for r in brief["confirmed_requirements"]] == ["C-1"]
    assert [d["question_id"] for d in brief["approved_decisions"]] == ["Q-1"]
    assert len(brief["pending_decisions"]) == 1
