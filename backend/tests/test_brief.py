from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_1_final_brief_generation_from_valid_project() -> None:
    payload = {
        "project_id": "freshbite-1",
        "project_title": "FreshBite — Meal Ordering",
        "client_name": "FreshBite Kitchen Co.",
        "estimated_budget": "$6,500",
        "target_timeline": "6 weeks",
        "original_client_message": "We need customer login, weekly menu catalog, and CSV kitchen export.",
        "requirements": [
            {
                "id": "CONF-1",
                "title": "Replace manual ordering",
                "description": "Move off Google Forms to web ordering.",
                "category": "objective",
                "status": "confirmed",
                "source_quote": "We need customer login",
                "confidence": 0.95,
                "developer_notes": "",
                "evidence_valid": True,
            },
            {
                "id": "CONF-2",
                "title": "Weekly Menu Catalog",
                "description": "Browse rotating weekly menus with dietary tags.",
                "category": "feature",
                "status": "confirmed",
                "source_quote": "weekly menu catalog",
                "confidence": 0.95,
                "developer_notes": "",
                "evidence_valid": True,
            },
            {
                "id": "CONF-3",
                "title": "Saturday CSV Kitchen Export",
                "description": "Export prep counts every Saturday morning as CSV.",
                "category": "deliverable",
                "status": "confirmed",
                "source_quote": "CSV kitchen export",
                "confidence": 0.92,
                "developer_notes": "",
                "evidence_valid": True,
            },
            {
                "id": "CONF-4",
                "title": "Brand Logo & Food Photos",
                "description": "Client will provide brand logo and food photos.",
                "category": "responsibility",
                "status": "confirmed",
                "source_quote": "customer login",
                "confidence": 0.9,
                "developer_notes": "",
                "evidence_valid": True,
            },
        ],
        "questions": [
            {
                "id": "Q-1",
                "question": "Online Stripe or also Cash on Delivery?",
                "related_requirement_id": "U-1",
                "developer_assumption": "Stripe only",
                "client_answer": "Stripe only at launch",
                "resolution_status": "approved",
                "probability_wrong": 0.5,
                "change_hours": 10.0,
            }
        ],
    }

    resp = client.post("/api/v1/brief/generate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["project_overview"]["project_name"] == "FreshBite — Meal Ordering"
    assert data["project_overview"]["client_name"] == "FreshBite Kitchen Co."
    assert "Replace manual ordering" in data["project_overview"]["objective"]
    assert len(data["confirmed_requirements"]) == 4
    assert len(data["functional_requirements"]) == 1
    assert "Saturday CSV Kitchen Export" in data["deliverables"][0]
    assert data["budget_and_timeline"]["budget"] == "$6,500"
    assert data["budget_and_timeline"]["timeline"] == "6 weeks"
    assert len(data["responsibilities"]["client"]) == 1
    assert len(data["approved_decisions"]) == 1
    assert data["approved_decisions"][0]["approved_answer"] == "Stripe only at launch"
    assert data["pending_decisions"] == []
    assert data["original_client_message"] == payload["original_client_message"]
    # Deliverables seeded from confirmed deliverables must NEVER be auto-completed
    assert len(data["suggested_checklist"]) == 1
    assert data["suggested_checklist"][0]["status"] == "Pending"
    assert data["suggested_checklist"][0]["completed"] is False


def test_2_only_confirmed_requirements_enter_confirmed_section() -> None:
    resp = client.post(
        "/api/v1/brief/generate",
        json={
            "project_id": "proj-filter",
            "project_title": "Filter Test",
            "requirements": [
                {
                    "id": "CONF-1",
                    "title": "Confirmed Login",
                    "description": "Email login",
                    "category": "feature",
                    "status": "confirmed",
                    "source_quote": "email login",
                    "evidence_valid": True,
                },
                {
                    "id": "UNC-1",
                    "title": "Unclear SMS Alerts",
                    "description": "Maybe SMS",
                    "category": "feature",
                    "status": "unclear",
                    "source_quote": "maybe SMS",
                    "evidence_valid": True,
                },
                {
                    "id": "MISS-1",
                    "title": "Missing Backup Policy",
                    "description": "Not specified",
                    "category": "constraint",
                    "status": "missing",
                    "source_quote": None,
                    "evidence_valid": True,
                },
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    confirmed_ids = [item["id"] for item in data["confirmed_requirements"]]
    assert confirmed_ids == ["CONF-1"]
    assert data["technical_constraints"] == []


def test_3_and_6_unapproved_answers_remain_pending_and_included() -> None:
    resp = client.post(
        "/api/v1/brief/generate",
        json={
            "project_id": "proj-decisions",
            "project_title": "Decision Rules",
            "questions": [
                {
                    "id": "Q-APPROVED",
                    "question": "Approved question?",
                    "client_answer": "Yes, Stripe only",
                    "resolution_status": "approved",
                },
                {
                    "id": "Q-PENDING",
                    "question": "Answered but unapproved?",
                    "client_answer": "Maybe SMS too",
                    "resolution_status": "pending_review",
                },
                {
                    "id": "Q-SKIPPED",
                    "question": "Skipped question?",
                    "client_answer": "",
                    "resolution_status": "skipped",
                },
                {
                    "id": "Q-FOLLOWUP",
                    "question": "Needs follow-up?",
                    "client_answer": "Checking with team",
                    "resolution_status": "needs_followup",
                },
                {
                    "id": "Q-UNANSWERED",
                    "question": "Unanswered?",
                    "client_answer": "",
                    "resolution_status": "unanswered",
                },
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert [d["question_id"] for d in data["approved_decisions"]] == ["Q-APPROVED"]
    pending_ids = [d["question_id"] for d in data["pending_decisions"]]
    assert pending_ids == ["Q-PENDING", "Q-SKIPPED", "Q-FOLLOWUP", "Q-UNANSWERED"]
    assert data["pending_decisions"][0]["recorded_answer"] == "Maybe SMS too"


def test_4_and_5_missing_dates_and_budgets_are_not_invented() -> None:
    resp = client.post(
        "/api/v1/brief/generate",
        json={
            "project_id": "proj-tbc",
            "project_title": "No Budget Or Date",
            "estimated_budget": "",
            "target_timeline": None,
            "requirements": [],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["budget_and_timeline"]["budget"] == "To be confirmed"
    assert data["budget_and_timeline"]["timeline"] == "To be confirmed"
    assert data["project_overview"]["client_name"] == "To be confirmed"
    assert data["project_overview"]["objective"] == "To be confirmed"
