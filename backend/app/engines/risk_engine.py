"""Deterministic rework risk calculation engine (Pure Python, no LLM).

Implements Scopeora Phase 3 risk math, validation, priority banding,
descending ranking, and the Hours-at-Risk meter for open decisions.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Iterable, List, Tuple

from app.models.schemas import (
    RankedRiskQuestion,
    ResolutionStatus,
    RiskPriorityCounts,
    RiskPriorityLevel,
    RiskQuestionInput,
    RiskRecalculateResponse,
)

OPEN_STATUSES: set[ResolutionStatus] = {
    "unanswered",
    "skipped",
    "pending_review",
    "needs_followup",
}


class DeterministicRiskEngine:
    """Pure Python deterministic rework risk calculator."""

    @staticmethod
    def validate_estimates(probability_wrong: float, change_hours: float) -> Tuple[float, float]:
        """Validate 0 <= probability_wrong <= 1 and change_hours >= 0."""
        if not (0.0 <= probability_wrong <= 1.0):
            raise ValueError(
                f"probability_wrong must be between 0 and 1 inclusive; got {probability_wrong}."
            )
        if change_hours < 0.0:
            raise ValueError(
                f"change_hours must be >= 0; got {change_hours}."
            )
        return float(probability_wrong), float(change_hours)

    @staticmethod
    def compute_expected_rework_hours(probability_wrong: float, change_hours: float) -> float:
        """Compute expected_rework_hours = probability_wrong * change_hours."""
        prob, hours = DeterministicRiskEngine.validate_estimates(
            probability_wrong, change_hours
        )
        return round(prob * hours, 2)

    @staticmethod
    def classify_priority(expected_rework_hours: float) -> RiskPriorityLevel:
        """Map numeric expected_rework_hours to explanatory priority bands.

        - High: 8 hours or more
        - Medium: 3 to less than 8 hours
        - Low: below 3 hours
        """
        if expected_rework_hours >= 8.0:
            return "High"
        if expected_rework_hours >= 3.0:
            return "Medium"
        return "Low"

    @staticmethod
    def is_open_decision(resolution_status: ResolutionStatus) -> bool:
        """Return True for all open statuses; False only for approved decisions."""
        return resolution_status in OPEN_STATUSES

    def evaluate_question(self, item: RiskQuestionInput) -> RankedRiskQuestion:
        """Independently compute deterministic risk metrics for a single question."""
        expected_hours = self.compute_expected_rework_hours(
            item.probability_wrong, item.change_hours
        )
        priority = self.classify_priority(expected_hours)
        is_open = self.is_open_decision(item.resolution_status)

        return RankedRiskQuestion(
            id=item.id,
            question=item.question,
            explanation=item.explanation,
            related_requirement_id=item.related_requirement_id,
            developer_assumption=item.developer_assumption,
            suggested_answer_options=list(item.suggested_answer_options),
            client_answer=item.client_answer,
            resolution_status=item.resolution_status,
            probability_wrong=round(float(item.probability_wrong), 4),
            change_hours=round(float(item.change_hours), 2),
            expected_rework_hours=expected_hours,
            priority_level=priority,
            is_open=is_open,
        )

    def recalculate(
        self,
        project_id: str,
        questions: Iterable[RiskQuestionInput],
    ) -> RiskRecalculateResponse:
        """Recalculate risk for all questions, rank open ones, and compute Hours-at-Risk."""
        evaluated: List[RankedRiskQuestion] = [
            self.evaluate_question(item) for item in questions
        ]

        open_questions = [q for q in evaluated if q.is_open]
        resolved_questions = [q for q in evaluated if not q.is_open]

        # Sort open questions strictly by numeric expected_rework_hours descending.
        ranked_open = sorted(
            open_questions,
            key=lambda q: (-q.expected_rework_hours, -q.change_hours, q.id),
        )
        ranked_resolved = sorted(
            resolved_questions,
            key=lambda q: (-q.expected_rework_hours, -q.change_hours, q.id),
        )

        total_hours_at_risk = round(
            sum(q.expected_rework_hours for q in ranked_open), 2
        )
        resolved_hours_mitigated = round(
            sum(q.expected_rework_hours for q in ranked_resolved), 2
        )

        priority_counts = RiskPriorityCounts(
            high=sum(1 for q in ranked_open if q.priority_level == "High"),
            medium=sum(1 for q in ranked_open if q.priority_level == "Medium"),
            low=sum(1 for q in ranked_open if q.priority_level == "Low"),
        )

        return RiskRecalculateResponse(
            project_id=project_id,
            total_hours_at_risk=total_hours_at_risk,
            resolved_hours_mitigated=resolved_hours_mitigated,
            open_decisions_count=len(ranked_open),
            resolved_decisions_count=len(ranked_resolved),
            priority_counts=priority_counts,
            ranked_open_questions=ranked_open,
            resolved_questions=ranked_resolved,
            all_questions=[*ranked_open, *ranked_resolved],
            recalculated_at=datetime.now(timezone.utc),
        )
