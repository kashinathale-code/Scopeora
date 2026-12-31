from app.engines.mismatch_engine import (
    DeterministicMismatchEngine,
    compare_assumption_and_answer,
)


def test_1_identical_strings_produce_match() -> None:
    assert compare_assumption_and_answer("Stripe only", "Stripe only") == "MATCH"


def test_2_different_strings_produce_mismatch() -> None:
    assert (
        compare_assumption_and_answer("Stripe only", "Stripe and Cash on Delivery")
        == "MISMATCH"
    )


def test_3_leading_and_trailing_spaces_ignored() -> None:
    assert (
        compare_assumption_and_answer(
            "  Email notifications only  ",
            "Email notifications only   ",
        )
        == "MATCH"
    )


def test_4_case_insensitive_comparison() -> None:
    assert (
        compare_assumption_and_answer(
            "Client Provides Menu Photos",
            "client provides menu photos",
        )
        == "MATCH"
    )


def test_5_null_answer_produces_awaiting_answer() -> None:
    assert compare_assumption_and_answer("Stripe only", None) == "AWAITING ANSWER"


def test_6_empty_answer_produces_awaiting_answer_and_never_matches() -> None:
    assert compare_assumption_and_answer("Stripe only", "") == "AWAITING ANSWER"
    assert compare_assumption_and_answer("", "") == "AWAITING ANSWER"
    assert compare_assumption_and_answer("   ", "   ") == "AWAITING ANSWER"


def test_7_missing_developer_assumption_handled() -> None:
    assert (
        compare_assumption_and_answer("", "Client will provide food photos")
        == "ASSUMPTION NOT PROVIDED"
    )
    assert (
        compare_assumption_and_answer(None, "Client will provide food photos")
        == "ASSUMPTION NOT PROVIDED"
    )


def test_8_to_12_engine_preserves_originals_and_independent_approval() -> None:
    engine = DeterministicMismatchEngine()
    questions = [
        {
            "id": "Q-1",
            "related_requirement_id": "U-1",
            "question": "Payment method?",
            "developer_assumption": "  Stripe Only ",
            "client_answer": "stripe only  ",
            "resolution_status": "pending_review",
        },
        {
            "id": "Q-2",
            "related_requirement_id": "U-2",
            "question": "Order notification channels?",
            "developer_assumption": "Email only",
            "client_answer": "Email + SMS + WhatsApp",
            "resolution_status": "pending_review",
        },
    ]

    records = engine.build_comparisons(questions, reviewed_map={"Q-2": True})

    # Match does not auto-approve; original strings preserved
    assert records[0].comparison_status == "MATCH"
    assert records[0].resolution_status == "pending_review"
    assert records[0].developer_assumption == "  Stripe Only "
    assert records[0].client_answer == "stripe only  "

    # Mismatch does not auto-reject; reviewed status stored independently
    assert records[1].comparison_status == "MISMATCH"
    assert records[1].resolution_status == "pending_review"
    assert records[1].reviewed is True
    assert records[1].client_answer == "Email + SMS + WhatsApp"

    # Updating answer recalculates status
    questions[1]["client_answer"] = "email only"
    updated_records = engine.build_comparisons(questions, reviewed_map={"Q-2": True})
    assert updated_records[1].comparison_status == "MATCH"
