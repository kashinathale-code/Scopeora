"""Deterministic Final Project Brief generator (Pure Python, no LLM).

Assembles a grounded 10-section project brief strictly from saved project
information, confirmed requirements, and explicitly approved decisions.
Never invents budgets, dates, features, or responsibilities, and never
converts unapproved answers or unclear/missing AI suggestions into confirmed scope.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from app.models.schemas import (
    BriefApprovedDecision,
    BriefBudgetTimelineSection,
    BriefGenerateRequest,
    BriefGenerateResponse,
    BriefOverviewSection,
    BriefPendingDecision,
    BriefRequirementEntry,
    BriefResponsibilitiesSection,
    DeliverableChecklistItem,
    ExtractedRequirement,
)

TBC_LABEL = "To be confirmed"

DESIGN_KEYWORDS = (
    "design",
    "ui",
    "ux",
    "brand",
    "logo",
    "theme",
    "color",
    "font",
    "layout",
    "photo",
    "image",
    "visual",
    "figma",
)

CLIENT_RESP_KEYWORDS = (
    "client will",
    "client provides",
    "client to provide",
    "client owns",
    "we will provide",
    "restaurant will",
    "customer will",
    "brand logo",
    "stripe account",
)

DEV_RESP_KEYWORDS = (
    "developer will",
    "team will",
    "we will build",
    "build",
    "implement",
    "deploy",
    "integrate",
)


def _format_req_line(req: ExtractedRequirement) -> str:
    if req.description and req.description.lower() != req.title.lower():
        return f"{req.title}: {req.description}"
    return req.title


class DeterministicBriefEngine:
    """Pure Python grounded project brief assembler."""

    def generate(self, payload: BriefGenerateRequest) -> BriefGenerateResponse:
        # Strictly filter to CONFIRMED requirements only.
        # Unclear and missing items MUST NEVER enter confirmed sections.
        confirmed_reqs: List[ExtractedRequirement] = [
            req for req in payload.requirements if req.status == "confirmed"
        ]

        confirmed_entries: List[BriefRequirementEntry] = [
            BriefRequirementEntry(
                id=req.id,
                title=req.title,
                description=req.description,
                category=req.category,
                source_quote=req.source_quote,
                evidence_valid=req.evidence_valid,
            )
            for req in confirmed_reqs
        ]

        # Support legacy string list fallback only when explicitly provided as confirmed_requirements
        if not confirmed_entries and payload.confirmed_requirements:
            confirmed_entries = [
                BriefRequirementEntry(
                    id=f"CONF-{idx}",
                    title=text.strip(),
                    description="",
                    category="feature",
                    source_quote=None,
                    evidence_valid=False,
                )
                for idx, text in enumerate(payload.confirmed_requirements, start=1)
                if text and text.strip()
            ]

        # Separate explicitly approved decisions from all pending decisions.
        approved_decisions: List[BriefApprovedDecision] = []
        pending_decisions: List[BriefPendingDecision] = []

        for q in payload.questions:
            answer_text = (q.client_answer or "").strip()
            if q.resolution_status == "approved" and answer_text:
                approved_decisions.append(
                    BriefApprovedDecision(
                        question_id=q.id,
                        related_requirement_id=q.related_requirement_id,
                        question=q.question,
                        approved_answer=answer_text,
                        developer_assumption=q.developer_assumption,
                    )
                )
            else:
                pending_decisions.append(
                    BriefPendingDecision(
                        question_id=q.id,
                        related_requirement_id=q.related_requirement_id,
                        question=q.question,
                        recorded_answer=answer_text,
                        resolution_status=q.resolution_status,
                        developer_assumption=q.developer_assumption,
                    )
                )

        # 1. Project Overview
        client_name = (payload.client_name or "").strip() or TBC_LABEL
        objective_items = [
            _format_req_line(r) for r in confirmed_reqs if r.category == "objective"
        ]
        objective_text = (
            " | ".join(objective_items) if objective_items else TBC_LABEL
        )
        summary_parts = [
            f"{payload.project_title} for {client_name}.",
            f"Grounded in {len(confirmed_entries)} confirmed requirement(s), "
            f"{len(approved_decisions)} approved decision(s), and "
            f"{len(pending_decisions)} pending decision(s).",
        ]
        if payload.developer_notes and payload.developer_notes.strip():
            summary_parts.append(f"Developer notes: {payload.developer_notes.strip()}")

        overview = BriefOverviewSection(
            project_name=payload.project_title.strip(),
            client_name=client_name,
            objective=objective_text,
            summary=" ".join(summary_parts),
        )

        # 3. Functional Requirements (confirmed features & decisions)
        functional_requirements = [
            _format_req_line(r)
            for r in confirmed_reqs
            if r.category in ("feature", "decision")
        ]
        if not functional_requirements and confirmed_entries and not confirmed_reqs:
            functional_requirements = [entry.title for entry in confirmed_entries]

        # 4. Deliverables (confirmed deliverables + user checklist items, deduplicated)
        deliverables: List[str] = []
        seen_deliverables: set[str] = set()
        for r in confirmed_reqs:
            if r.category == "deliverable":
                line = _format_req_line(r)
                key = line.lower()
                if key not in seen_deliverables:
                    deliverables.append(line)
                    seen_deliverables.add(key)

        for item in payload.deliverables_checklist:
            title = item.title.strip()
            if title and title.lower() not in seen_deliverables:
                deliverables.append(title)
                seen_deliverables.add(title.lower())

        # 5. Design Requirements (confirmed items mentioning design/branding/UI)
        design_requirements = [
            _format_req_line(r)
            for r in confirmed_reqs
            if any(
                kw in f"{r.title} {r.description}".lower()
                for kw in DESIGN_KEYWORDS
            )
        ]

        # 6. Technical Constraints (confirmed constraint items)
        technical_constraints = [
            _format_req_line(r)
            for r in confirmed_reqs
            if r.category == "constraint"
        ]

        # 7. Budget and Timeline (NEVER invent missing budget or deadline)
        budget_value = (payload.estimated_budget or "").strip() or TBC_LABEL
        confirmed_deadlines = [
            _format_req_line(r)
            for r in confirmed_reqs
            if r.category == "deadline"
        ]
        timeline_value = (payload.target_timeline or "").strip()
        if not timeline_value:
            timeline_value = (
                " | ".join(confirmed_deadlines) if confirmed_deadlines else TBC_LABEL
            )
        timeline_notes = (
            " | ".join(confirmed_deadlines)
            if confirmed_deadlines and (payload.target_timeline or "").strip()
            else ""
        )

        budget_and_timeline = BriefBudgetTimelineSection(
            budget=budget_value,
            timeline=timeline_value,
            notes=timeline_notes,
        )

        # 8. Responsibilities (separate client vs developer from confirmed responsibility items only)
        client_resps: List[str] = []
        developer_resps: List[str] = []
        for r in confirmed_reqs:
            if r.category != "responsibility":
                continue
            line = _format_req_line(r)
            lowered = line.lower()
            if any(kw in lowered for kw in CLIENT_RESP_KEYWORDS):
                client_resps.append(line)
            elif any(kw in lowered for kw in DEV_RESP_KEYWORDS):
                developer_resps.append(line)
            else:
                client_resps.append(line)

        responsibilities = BriefResponsibilitiesSection(
            client=client_resps,
            developer=developer_resps,
        )

        # Deliverables checklist preservation:
        # Preserve existing checklist items verbatim; only seed new Pending items
        # from confirmed deliverables if checklist is empty. Never auto-complete!
        if payload.deliverables_checklist:
            suggested_checklist = [
                DeliverableChecklistItem(
                    id=item.id,
                    title=item.title,
                    description=item.description,
                    status=item.status,
                    completed=bool(item.completed and item.status == "Completed"),
                )
                for item in payload.deliverables_checklist
            ]
        else:
            suggested_checklist = [
                DeliverableChecklistItem(
                    id=f"DEL-{idx}",
                    title=title,
                    description="Derived from confirmed project deliverable.",
                    status="Pending",
                    completed=False,
                )
                for idx, title in enumerate(deliverables, start=1)
            ]

        return BriefGenerateResponse(
            project_id=payload.project_id,
            project_overview=overview,
            confirmed_requirements=confirmed_entries,
            functional_requirements=functional_requirements,
            deliverables=deliverables,
            design_requirements=design_requirements,
            technical_constraints=technical_constraints,
            budget_and_timeline=budget_and_timeline,
            responsibilities=responsibilities,
            approved_decisions=approved_decisions,
            pending_decisions=pending_decisions,
            suggested_checklist=suggested_checklist,
            original_client_message=payload.original_client_message,
            generated_at=datetime.now(timezone.utc),
        )
