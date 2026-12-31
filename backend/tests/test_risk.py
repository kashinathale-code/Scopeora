import pytest
from fastapi.testclient import TestClient

from app.engines.evidence_validator import EvidenceValidator
from app.engines.risk_engine import DeterministicRiskEngine
from app.main import app
from app.models.schemas import RiskQuestionInput

client = TestClient(app)


def _sample_questions() -> list[dict]:
    return [
        {
            "id": "Q-U1",
            "question": "Will launch support online Stripe payment only or also Cash on Delivery?",
            "explanation": "COD requires rider reconciliation and cash confirmation workflows.",
            "related_requirement_id": "U-1",
            "developer_assumption": "Online Stripe payment only.",
            "suggested_answer_options": ["Stripe only", "Stripe + Cash on Delivery"],
            "client_answer": "",
            "resolution_status": "unanswered",
            "probability_wrong": 0.5,
            "change_hours": 16.0,  # 8.0h -> High
        },
        {
            "id": "Q-U2",
            "question": "Which order notification channels are required at launch?",
            "explanation": "SMS/WhatsApp require third-party provider billing and templates.",
            "related_requirement_id": "U-2",
            "developer_assumption": "Email notifications only.",
            "suggested_answer_options": ["Email only", "Email + SMS", "Email + WhatsApp"],
            "client_answer": "",
            "resolution_status": "unanswered",
            "probability_wrong": 0.6,
            "change_hours": 10.0,  # 6.0h -> Medium
        },
        {
            "id": "Q-M1",
            "question": "Who owns hosting and domain setup?",
            "explanation": "Provisioning production infra adds setup and billing handoff time.",
            "related_requirement_id": "M-1",
            "developer_assumption": "Client provides cloud hosting and domain.",
            "suggested_answer_options": ["Client manages", "Developer provisions"],
            "client_answer": "",
            "resolution_status": "unanswered",
            "probability_wrong": 0.4,
            "change_hours": 5.0,  # 2.0h -> Low
        },
    ]


def test_1_basic_risk_calculation_and_priority_bands() -> None:
    engine = DeterministicRiskEngine()
    assert engine.compute_expected_rework_hours(0.5, 16.0) == 8.0
    assert engine.classify_priority(8.0) == "High"
    assert engine.classify_priority(7.99) == "Medium"
    assert engine.classify_priority(3.0) == "Medium"
    assert engine.classify_priority(2.99) == "Low"


def test_2_probability_validation() -> None:
    engine = DeterministicRiskEngine()
    with pytest.raises(ValueError):
        engine.validate_estimates(-0.1, 5.0)
    with pytest.raises(ValueError):
        engine.validate_estimates(1.05, 5.0)

    bad_low = client.post(
        "/api/v1/risk/recalculate",
        json={
            "project_id": "proj-1",
            "questions": [{"id": "Q-1", "question": "Test?", "probability_wrong": -0.2, "change_hours": 4}],
        },
    )
    assert bad_low.status_code == 422

    bad_high = client.post(
        "/api/v1/risk/recalculate",
        json={
            "project_id": "proj-1",
            "questions": [{"id": "Q-1", "question": "Test?", "probability_wrong": 1.2, "change_hours": 4}],
        },
    )
    assert bad_high.status_code == 422


def test_3_change_hour_validation() -> None:
    engine = DeterministicRiskEngine()
    with pytest.raises(ValueError):
        engine.validate_estimates(0.5, -1.0)

    bad_hours = client.post(
        "/api/v1/risk/recalculate",
        json={
            "project_id": "proj-1",
            "questions": [{"id": "Q-1", "question": "Test?", "probability_wrong": 0.5, "change_hours": -3}],
        },
    )
    assert bad_hours.status_code == 422


def test_4_descending_risk_sorting() -> None:
    questions = _sample_questions()
    # Reverse input order to prove sorting is strictly descending by expected_rework_hours
    reversed_input = [questions[2], questions[0], questions[1]]
    resp = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "proj-sort", "questions": reversed_input},
    )
    assert resp.status_code == 200
    data = resp.json()
    ranked_ids = [item["id"] for item in data["ranked_open_questions"]]
    assert ranked_ids == ["Q-U1", "Q-U2", "Q-M1"]
    assert [item["expected_rework_hours"] for item in data["ranked_open_questions"]] == [8.0, 6.0, 2.0]
    assert data["priority_counts"] == {"high": 1, "medium": 1, "low": 1}


def test_5_approved_question_excluded_from_total() -> None:
    questions = _sample_questions()
    questions[0]["client_answer"] = "Stripe only at launch"
    questions[0]["resolution_status"] = "approved"

    resp = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "proj-approved", "questions": questions},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_hours_at_risk"] == 8.0  # 6.0 + 2.0
    assert data["resolved_hours_mitigated"] == 8.0
    assert data["open_decisions_count"] == 2
    assert data["resolved_decisions_count"] == 1
    assert [q["id"] for q in data["ranked_open_questions"]] == ["Q-U2", "Q-M1"]
    assert [q["id"] for q in data["resolved_questions"]] == ["Q-U1"]


def test_6_skipped_question_included_in_total() -> None:
    questions = _sample_questions()
    questions[0]["resolution_status"] = "skipped"

    resp = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "proj-skip", "questions": questions},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_hours_at_risk"] == 16.0  # 8.0 + 6.0 + 2.0
    assert data["open_decisions_count"] == 3
    assert any(q["id"] == "Q-U1" and q["is_open"] is True for q in data["ranked_open_questions"])


def test_7_answered_but_unapproved_question_included() -> None:
    questions = _sample_questions()
    questions[0]["client_answer"] = "Probably Stripe only"
    questions[0]["resolution_status"] = "pending_review"
    questions[1]["client_answer"] = "Need to check SMS pricing"
    questions[1]["resolution_status"] = "needs_followup"

    resp = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "proj-unapproved", "questions": questions},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_hours_at_risk"] == 16.0
    assert data["open_decisions_count"] == 3
    assert data["resolved_decisions_count"] == 0


def test_8_reopening_restores_risk() -> None:
    questions = _sample_questions()
    questions[0]["client_answer"] = "Stripe only"
    questions[0]["resolution_status"] = "approved"

    approved_resp = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "proj-reopen", "questions": questions},
    ).json()
    assert approved_resp["total_hours_at_risk"] == 8.0

    # Reopen the approved question back to pending_review
    questions[0]["resolution_status"] = "pending_review"
    reopened_resp = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "proj-reopen", "questions": questions},
    ).json()
    assert reopened_resp["total_hours_at_risk"] == 16.0
    assert reopened_resp["open_decisions_count"] == 3


def test_9_edited_estimates_recalculate() -> None:
    questions = _sample_questions()
    questions[2]["probability_wrong"] = 0.9
    questions[2]["change_hours"] = 12.0  # 10.8h -> High, rises to #1!

    resp = client.post(
        "/api/v1/risk/recalculate",
        json={"project_id": "proj-edit", "questions": questions},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_hours_at_risk"] == 24.8  # 10.8 + 8.0 + 6.0
    assert data["ranked_open_questions"][0]["id"] == "Q-M1"
    assert data["ranked_open_questions"][0]["expected_rework_hours"] == 10.8
    assert data["ranked_open_questions"][0]["priority_level"] == "High"


def test_10_missing_m2_clarification_question_is_generated() -> None:
    validator = EvidenceValidator()
    raw_client_msg = (
        "We need online payment or cash on delivery, and order notifications. "
        "We want a simple restaurant app."
    )
    raw_ai_output = {
        "confirmed": [],
        "unclear": [
            {
                "id": "U-1",
                "title": "Online Payment vs Cash on Delivery",
                "description": "Payment mode unclear",
                "category": "feature",
                "source_quote": "online payment or cash on delivery",
                "confidence": 0.7,
                "developer_notes": "",
            },
            {
                "id": "U-2",
                "title": "Order Notification Channels",
                "description": "Notification channels unspecified",
                "category": "feature",
                "source_quote": "order notifications",
                "confidence": 0.7,
                "developer_notes": "",
            },
        ],
        "missing": [
            {
                "id": "M-1",
                "title": "Hosting and Domain Responsibility",
                "description": "Hosting owner not mentioned",
                "category": "responsibility",
                "source_quote": "",
                "confidence": 0.85,
                "developer_notes": "",
            },
            {
                "id": "M-2",
                "title": "Menu Content and Image Assets",
                "description": "Source of menu items, descriptions, prices, and food photos not stated",
                "category": "responsibility",
                "source_quote": "",
                "confidence": 0.9,
                "developer_notes": "",
            },
            {
                "id": "M-3",
                "title": "Admin Dashboard / Order Management",
                "description": "Order fulfillment admin workflows missing",
                "category": "feature",
                "source_quote": "",
                "confidence": 0.85,
                "developer_notes": "",
            },
        ],
        # Simulate AI omitting M-2 (and even M-3) from clarification_questions
        "clarification_questions": [
            {
                "id": "Q-1",
                "question": "Will launch support Stripe, Cash on Delivery, or both?",
                "explanation": "COD needs extra order verification flows.",
                "related_requirement_id": "U-1",
                "developer_assumption": "Stripe only",
                "suggested_answer_options": ["Stripe only", "Both"],
                "probability_wrong": 0.5,
                "change_hours": 10.0,
            },
            {
                "id": "Q-2",
                "question": "Which notification channels are needed?",
                "explanation": "SMS adds third-party cost.",
                "related_requirement_id": "U-2",
                "developer_assumption": "Email only",
                "suggested_answer_options": ["Email", "Email + SMS"],
                "probability_wrong": 0.6,
                "change_hours": 8.0,
            },
            {
                "id": "Q-3",
                "question": "Who manages hosting and domain setup?",
                "explanation": "Affects deployment ownership.",
                "related_requirement_id": "M-1",
                "developer_assumption": "Client manages",
                "suggested_answer_options": ["Client", "Developer"],
                "probability_wrong": 0.4,
                "change_hours": 4.0,
            },
        ],
    }

    _, unclear, missing, questions, _ = validator.validate_analysis(
        raw_ai_output,
        original_client_message=raw_client_msg,
    )

    covered_ids = {q.related_requirement_id for q in questions}
    for req in [*unclear, *missing]:
        assert req.id in covered_ids

    m2_questions = [q for q in questions if q.related_requirement_id == "M-2"]
    assert len(m2_questions) == 1
    assert (
        m2_questions[0].question
        == "Who will provide the restaurant's menu items, descriptions, prices and food photographs?"
    )
    assert len(m2_questions[0].suggested_answer_options) >= 2
