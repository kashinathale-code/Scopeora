"""Deterministic Mismatch Detection Engine (Pure Python, no LLM).

Compares developer_assumption versus client_answer per clarification question
without modifying original strings or coupling comparison status to approval.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Iterable, List, Literal, Optional

MismatchStatus = Literal[
    "MATCH",
    "MISMATCH",
    "AWAITING ANSWER",
    "ASSUMPTION NOT PROVIDED",
]


def _normalize(value: Optional[str]) -> str:
    if not isinstance(value, str):
        return ""
    return value.strip().lower()


def compare_assumption_and_answer(
    developer_assumption: Optional[str],
    client_answer: Optional[str],
) -> MismatchStatus:
    """Deterministically compare developer assumption against recorded client answer.

    Rules:
    - If client_answer is null or empty after trimming -> AWAITING ANSWER
    - If developer_assumption is null or empty after trimming -> ASSUMPTION NOT PROVIDED
    - Trim whitespace and compare case-insensitively: equal -> MATCH, else -> MISMATCH
    - Never treat empty values as matches.
    """
    normalized_answer = _normalize(client_answer)
    if not normalized_answer:
        return "AWAITING ANSWER"

    normalized_assumption = _normalize(developer_assumption)
    if not normalized_assumption:
        return "ASSUMPTION NOT PROVIDED"

    if normalized_assumption == normalized_answer:
        return "MATCH"
    return "MISMATCH"


@dataclass(frozen=True)
class MismatchComparisonRecord:
    """Immutable comparison record preserving original assumption, answer, and approval."""

    question_id: str
    related_requirement_id: str
    question: str
    developer_assumption: Optional[str]
    client_answer: Optional[str]
    comparison_status: MismatchStatus
    reviewed: bool
    resolution_status: str


class DeterministicMismatchEngine:
    """Pure Python mismatch comparison helper across project clarification questions."""

    def build_comparisons(
        self,
        questions: Iterable[Dict],
        reviewed_map: Optional[Dict[str, bool]] = None,
    ) -> List[MismatchComparisonRecord]:
        reviews = reviewed_map or {}
        records: List[MismatchComparisonRecord] = []
        for q in questions:
            q_id = str(q.get("id") or "")
            raw_assumption = q.get("developer_assumption")
            raw_answer = q.get("client_answer")
            status = compare_assumption_and_answer(raw_assumption, raw_answer)
            records.append(
                MismatchComparisonRecord(
                    question_id=q_id,
                    related_requirement_id=str(q.get("related_requirement_id") or ""),
                    question=str(q.get("question") or ""),
                    developer_assumption=raw_assumption,
                    client_answer=raw_answer,
                    comparison_status=status,
                    reviewed=bool(reviews.get(q_id, False)),
                    resolution_status=str(q.get("resolution_status") or "unanswered"),
                )
            )
        return records
