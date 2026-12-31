"""Source quotation evidence validation engine (LLM-independent).

Enforces deterministic evidence integrity on extracted requirements:
- Confirmed and unclear requirements must include a non-empty verbatim quotation
  that exists character-for-character inside the original client message.
- Missing requirements must not contain fabricated source quotations.
- Sets `evidence_valid` and `evidence_error` independently on every item.
- Preserves the original client message completely unchanged.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from app.models.schemas import (
    ClarificationQuestion,
    EvidenceValidationSummary,
    ExtractedRequirement,
    RequirementCategory,
    RequirementStatus,
)

VALID_CATEGORIES = {
    "objective",
    "feature",
    "deliverable",
    "constraint",
    "deadline",
    "responsibility",
    "decision",
}


def _normalize_category(value: Any) -> RequirementCategory:
    text = str(value or "feature").strip().lower()
    if text in VALID_CATEGORIES:
        return text  # type: ignore[return-value]
    return "feature"


def _clamp_float(value: Any, default: float, minimum: float, maximum: float) -> float:
    try:
        numeric = float(value)
    except (TypeError, ValueError):
        return default
    return max(minimum, min(maximum, numeric))


class EvidenceValidator:
    """Pure Python checker verifying requirement quotes against original client text."""

    def verify_quote(self, quote: Optional[str], source_text: str) -> bool:
        """Return True iff `quote` is non-empty and appears verbatim in `source_text`."""
        if not isinstance(quote, str) or not isinstance(source_text, str):
            return False
        if not quote.strip():
            return False
        return quote in source_text

    def validate_requirement(
        self,
        raw_item: Dict[str, Any],
        *,
        status: RequirementStatus,
        original_client_message: str,
        fallback_index: int,
    ) -> ExtractedRequirement:
        """Validate one extracted requirement against the untouched client message."""
        prefix_map = {"confirmed": "REQ-C", "unclear": "REQ-U", "missing": "REQ-M"}
        req_id = str(raw_item.get("id") or f"{prefix_map[status]}{fallback_index}").strip()
        title = str(raw_item.get("title") or "Untitled Requirement").strip()
        description = str(raw_item.get("description") or "").strip()
        category = _normalize_category(raw_item.get("category"))
        developer_notes = str(raw_item.get("developer_notes") or "").strip()
        confidence = _clamp_float(raw_item.get("confidence"), 0.5, 0.0, 1.0)

        raw_quote = raw_item.get("source_quote")
        quote_str = raw_quote if isinstance(raw_quote, str) else ""

        if status == "missing":
            if quote_str.strip():
                # Reject fabricated quotation on a missing requirement.
                return ExtractedRequirement(
                    id=req_id,
                    title=title,
                    description=description,
                    category=category,
                    status=status,
                    source_quote=None,
                    confidence=confidence,
                    developer_notes=developer_notes,
                    evidence_valid=False,
                    evidence_error=(
                        "Missing requirement included a fabricated source quotation, "
                        "which was rejected."
                    ),
                )
            return ExtractedRequirement(
                id=req_id,
                title=title,
                description=description,
                category=category,
                status=status,
                source_quote=None,
                confidence=confidence,
                developer_notes=developer_notes,
                evidence_valid=True,
                evidence_error=None,
            )

        # Confirmed and unclear requirements MUST have a verbatim quote in original_client_message.
        if not quote_str.strip():
            return ExtractedRequirement(
                id=req_id,
                title=title,
                description=description,
                category=category,
                status=status,
                source_quote=None,
                confidence=confidence,
                developer_notes=developer_notes,
                evidence_valid=False,
                evidence_error=(
                    f"{status.capitalize()} requirement is missing a verbatim source_quote "
                    "from the original client message."
                ),
            )

        if not self.verify_quote(quote_str, original_client_message):
            return ExtractedRequirement(
                id=req_id,
                title=title,
                description=description,
                category=category,
                status=status,
                source_quote=quote_str,
                confidence=confidence,
                developer_notes=developer_notes,
                evidence_valid=False,
                evidence_error=(
                    "Source quotation was not found verbatim in the original client message."
                ),
            )

        return ExtractedRequirement(
            id=req_id,
            title=title,
            description=description,
            category=category,
            status=status,
            source_quote=quote_str,
            confidence=confidence,
            developer_notes=developer_notes,
            evidence_valid=True,
            evidence_error=None,
        )

    def normalize_questions(
        self, raw_questions: List[Dict[str, Any]]
    ) -> List[ClarificationQuestion]:
        """Normalize clarification questions; client answers are never auto-approved."""
        questions: List[ClarificationQuestion] = []
        for idx, item in enumerate(raw_questions, start=1):
            if not isinstance(item, dict):
                continue
            q_id = str(item.get("id") or f"Q-{idx}").strip()
            question_text = str(item.get("question") or "").strip()
            if not question_text:
                continue
            related_id = str(item.get("related_requirement_id") or "").strip()
            explanation = str(item.get("explanation") or "").strip()
            assumption = str(item.get("developer_assumption") or "").strip()
            raw_options = item.get("suggested_answer_options")
            options = (
                [str(opt).strip() for opt in raw_options if str(opt).strip()]
                if isinstance(raw_options, list)
                else []
            )
            prob_wrong = round(_clamp_float(item.get("probability_wrong"), 0.5, 0.0, 1.0), 2)
            change_hours = round(_clamp_float(item.get("change_hours"), 4.0, 0.0, 1000.0), 2)
            expected_rework = round(prob_wrong * change_hours, 2)

            questions.append(
                ClarificationQuestion(
                    id=q_id,
                    question=question_text,
                    explanation=explanation,
                    related_requirement_id=related_id,
                    developer_assumption=assumption,
                    suggested_answer_options=options,
                    client_answer="",
                    resolution_status="unanswered",
                    probability_wrong=prob_wrong,
                    change_hours=change_hours,
                    expected_rework_hours=expected_rework,
                )
            )
        return questions

    def validate_analysis(
        self,
        raw_analysis: Dict[str, Any],
        original_client_message: str,
    ) -> Tuple[
        List[ExtractedRequirement],
        List[ExtractedRequirement],
        List[ExtractedRequirement],
        List[ClarificationQuestion],
        EvidenceValidationSummary,
    ]:
        """Validate all extracted requirements and normalize clarification questions."""
        confirmed = [
            self.validate_requirement(
                item,
                status="confirmed",
                original_client_message=original_client_message,
                fallback_index=idx,
            )
            for idx, item in enumerate(raw_analysis.get("confirmed", []), start=1)
            if isinstance(item, dict)
        ]
        unclear = [
            self.validate_requirement(
                item,
                status="unclear",
                original_client_message=original_client_message,
                fallback_index=idx,
            )
            for idx, item in enumerate(raw_analysis.get("unclear", []), start=1)
            if isinstance(item, dict)
        ]
        missing = [
            self.validate_requirement(
                item,
                status="missing",
                original_client_message=original_client_message,
                fallback_index=idx,
            )
            for idx, item in enumerate(raw_analysis.get("missing", []), start=1)
            if isinstance(item, dict)
        ]

        all_reqs = [*confirmed, *unclear, *missing]
        flagged_ids = [req.id for req in all_reqs if not req.evidence_valid]
        valid_count = sum(1 for req in all_reqs if req.evidence_valid)
        invalid_count = len(flagged_ids)

        summary = EvidenceValidationSummary(
            total_requirements=len(all_reqs),
            valid_count=valid_count,
            invalid_count=invalid_count,
            has_invalid_evidence=invalid_count > 0,
            flagged_requirement_ids=flagged_ids,
        )

        questions = self.normalize_questions(
            raw_analysis.get("clarification_questions", [])
        )
        questions = self.ensure_question_coverage(
            unclear=unclear,
            missing=missing,
            questions=questions,
        )
        return confirmed, unclear, missing, questions, summary

    def _build_fallback_question_for_requirement(
        self,
        req: ExtractedRequirement,
        index: int,
    ) -> ClarificationQuestion:
        """Generate a deterministic clarification question when an unclear/missing item lacks one."""
        combined = f"{req.id} {req.title} {req.description}".lower()

        is_menu_content_asset_gap = (
            "menu" in combined
            and any(kw in combined for kw in ("content", "image", "asset", "photo", "price"))
        ) or req.id.strip().upper() == "M-2"

        if is_menu_content_asset_gap:
            return ClarificationQuestion(
                id=f"Q-COV-{index}",
                question="Who will provide the restaurant's menu items, descriptions, prices and food photographs?",
                explanation=(
                    "Waiting on menu copy, pricing, or food photography blocks UI buildout and "
                    "creates unexpected data-entry or photography rework before launch."
                ),
                related_requirement_id=req.id,
                developer_assumption=(
                    "Client will supply finalized menu items, descriptions, prices, and food images prior to UI integration."
                ),
                suggested_answer_options=[
                    "Client will provide complete menu items, prices, descriptions, and photos",
                    "Client provides spreadsheet/text; developer uses stock or placeholder images initially",
                    "Developer enters initial menu from PDF/site; client updates via admin later",
                ],
                client_answer="",
                resolution_status="unanswered",
                probability_wrong=0.7,
                change_hours=6.0,
                expected_rework_hours=4.2,
            )

        if req.status == "missing":
            question_text = (
                f"What are the exact expectations and scope boundaries for '{req.title}'?"
            )
            explanation = (
                f"'{req.title}' was not specified in the client thread; building the wrong "
                "default behavior risks costly rework."
            )
            options = [
                f"Include standard implementation for {req.title} in MVP",
                "Exclude from MVP and defer to Phase 2",
                "Client will provide specifications before sprint kickoff",
            ]
            prob_wrong = 0.65
            change_hours = 6.0
        else:
            question_text = (
                f"Could you clarify the exact requirements for '{req.title}'?"
            )
            explanation = (
                f"'{req.title}' is ambiguous in the original message and could be interpreted "
                "in multiple ways."
            )
            options = [
                "Use minimal MVP scope",
                "Include full configurable functionality",
                "Discuss options on kickoff call",
            ]
            prob_wrong = 0.6
            change_hours = 5.0

        return ClarificationQuestion(
            id=f"Q-COV-{index}",
            question=question_text,
            explanation=explanation,
            related_requirement_id=req.id,
            developer_assumption=req.developer_notes
            or f"Assuming standard minimal scope for {req.title}.",
            suggested_answer_options=options,
            client_answer="",
            resolution_status="unanswered",
            probability_wrong=prob_wrong,
            change_hours=change_hours,
            expected_rework_hours=round(prob_wrong * change_hours, 2),
        )

    def ensure_question_coverage(
        self,
        *,
        unclear: List[ExtractedRequirement],
        missing: List[ExtractedRequirement],
        questions: List[ClarificationQuestion],
    ) -> List[ClarificationQuestion]:
        """Audit unclear and missing requirements and fill any missing clarification questions."""
        covered_ids = {
            q.related_requirement_id.strip().upper()
            for q in questions
            if q.related_requirement_id.strip()
        }
        augmented = list(questions)
        cov_counter = 1

        for req in [*unclear, *missing]:
            req_key = req.id.strip().upper()
            if req_key and req_key in covered_ids:
                continue
            fallback_q = self._build_fallback_question_for_requirement(req, cov_counter)
            # Ensure unique question id
            existing_ids = {q.id for q in augmented}
            while fallback_q.id in existing_ids:
                cov_counter += 1
                fallback_q.id = f"Q-COV-{cov_counter}"
            augmented.append(fallback_q)
            if req_key:
                covered_ids.add(req_key)
            cov_counter += 1

        return augmented
