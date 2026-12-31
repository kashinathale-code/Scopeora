from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


class HealthResponse(BaseModel):
    """Response model for GET /health."""

    status: Literal["ok"]
    service: str
    version: str
    environment: str
    timestamp: datetime
    phase: str
    engines: dict[str, str]
    gemini_configured: bool


class DeveloperAssumption(BaseModel):
    """Developer assumption captured prior to client clarification."""

    id: str
    topic: str
    assumption: str


class AnalyzeRequest(BaseModel):
    """Request contract for POST /api/v1/analyze."""

    project_id: str = Field(..., min_length=1, max_length=120)
    project_title: str = Field(..., min_length=1, max_length=200)
    client_name: Optional[str] = Field(default=None, max_length=200)
    client_messages: str = Field(
        ...,
        min_length=1,
        max_length=50000,
        description="Raw client message thread",
    )
    developer_notes: Optional[str] = Field(default=None, max_length=10000)
    assumptions: List[DeveloperAssumption] = Field(default_factory=list, max_length=100)

    @field_validator("project_id", "project_title")
    @classmethod
    def validate_non_blank_strings(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("Field must not be empty or whitespace only.")
        return value

    @field_validator("client_messages")
    @classmethod
    def validate_non_blank_client_messages(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("client_messages must not be empty or whitespace only.")
        # Preserve original client_messages untouched for exact verbatim evidence matching.
        return value


RequirementStatus = Literal["confirmed", "unclear", "missing"]
RequirementCategory = Literal[
    "objective",
    "feature",
    "deliverable",
    "constraint",
    "deadline",
    "responsibility",
    "decision",
]
ResolutionStatus = Literal[
    "unanswered",
    "pending_review",
    "approved",
    "needs_followup",
    "skipped",
]
RiskPriorityLevel = Literal["High", "Medium", "Low"]


class ExtractedRequirement(BaseModel):
    """Individual requirement extracted from client messages and verified by EvidenceValidator."""

    id: str
    title: str
    description: str
    category: RequirementCategory = "feature"
    status: RequirementStatus
    source_quote: Optional[str] = None
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    developer_notes: str = ""
    evidence_valid: bool = False
    evidence_error: Optional[str] = None


class ClarificationQuestion(BaseModel):
    """Editable clarification question targeting an unclear or missing requirement."""

    id: str
    question: str
    explanation: str = ""
    related_requirement_id: str
    developer_assumption: str = ""
    suggested_answer_options: List[str] = Field(default_factory=list)
    client_answer: str = ""
    resolution_status: ResolutionStatus = "unanswered"
    probability_wrong: float = Field(default=0.5, ge=0.0, le=1.0)
    change_hours: float = Field(default=4.0, ge=0.0)
    expected_rework_hours: float = Field(default=2.0, ge=0.0)


class EvidenceValidationSummary(BaseModel):
    """Aggregate summary produced independently by EvidenceValidator."""

    total_requirements: int
    valid_count: int
    invalid_count: int
    has_invalid_evidence: bool
    flagged_requirement_ids: List[str] = Field(default_factory=list)


class AnalyzeResponse(BaseModel):
    """Response model for POST /api/v1/analyze."""

    status: Literal["ok"] = "ok"
    project_id: str
    project_title: str
    original_client_message: str
    confirmed: List[ExtractedRequirement] = Field(default_factory=list)
    unclear: List[ExtractedRequirement] = Field(default_factory=list)
    missing: List[ExtractedRequirement] = Field(default_factory=list)
    clarification_questions: List[ClarificationQuestion] = Field(default_factory=list)
    evidence_summary: EvidenceValidationSummary
    model_used: str
    analyzed_at: datetime


class AnalyzeErrorResponse(BaseModel):
    """Structured actionable error response preserving original client text for fallback."""

    status: Literal["error"] = "error"
    error_code: Literal[
        "gemini_not_configured",
        "gemini_unavailable",
        "malformed_ai_response",
    ]
    detail: str
    manual_fallback_available: bool = True
    original_client_message: str


class ClientAnswerInput(BaseModel):
    """Client response paired with a clarification question."""

    question_id: str
    question: str
    developer_assumption: Optional[str] = None
    client_answer: str


class RiskQuestionInput(BaseModel):
    """Question input payload validated for deterministic risk recalculation."""

    id: str = Field(..., min_length=1)
    question: str = Field(..., min_length=1)
    explanation: str = ""
    related_requirement_id: str = ""
    developer_assumption: str = ""
    suggested_answer_options: List[str] = Field(default_factory=list)
    client_answer: str = ""
    resolution_status: ResolutionStatus = "unanswered"
    probability_wrong: float = Field(default=0.5, ge=0.0, le=1.0)
    change_hours: float = Field(default=4.0, ge=0.0)


class RankedRiskQuestion(BaseModel):
    """Question enriched with deterministic risk calculations and priority band."""

    id: str
    question: str
    explanation: str = ""
    related_requirement_id: str = ""
    developer_assumption: str = ""
    suggested_answer_options: List[str] = Field(default_factory=list)
    client_answer: str = ""
    resolution_status: ResolutionStatus
    probability_wrong: float
    change_hours: float
    expected_rework_hours: float
    priority_level: RiskPriorityLevel
    is_open: bool


class RiskPriorityCounts(BaseModel):
    """Counts of open decisions grouped by priority band."""

    high: int = 0
    medium: int = 0
    low: int = 0


class RiskRecalculateRequest(BaseModel):
    """Request contract for POST /api/v1/risk/recalculate."""

    project_id: str = Field(..., min_length=1)
    questions: List[RiskQuestionInput] = Field(default_factory=list)
    confirmed_count: int = Field(default=0, ge=0)
    unclear_count: int = Field(default=0, ge=0)
    missing_count: int = Field(default=0, ge=0)
    resolved_question_ids: List[str] = Field(default_factory=list)
    answers: List[ClientAnswerInput] = Field(default_factory=list)
    estimated_budget_usd: Optional[float] = Field(default=None, ge=0)


class RiskRecalculateResponse(BaseModel):
    """Response model for POST /api/v1/risk/recalculate."""

    status: Literal["ok"] = "ok"
    project_id: str
    total_hours_at_risk: float
    resolved_hours_mitigated: float
    open_decisions_count: int
    resolved_decisions_count: int
    priority_counts: RiskPriorityCounts
    ranked_open_questions: List[RankedRiskQuestion] = Field(default_factory=list)
    resolved_questions: List[RankedRiskQuestion] = Field(default_factory=list)
    all_questions: List[RankedRiskQuestion] = Field(default_factory=list)
    recalculated_at: datetime


ChecklistStatus = Literal["Pending", "In Progress", "Completed"]


class DeliverableChecklistItem(BaseModel):
    """Editable deliverable checklist item persisted in Local Storage."""

    id: str
    title: str
    description: str = ""
    status: ChecklistStatus = "Pending"
    completed: bool = False


class BriefGenerateRequest(BaseModel):
    """Request contract for POST /api/v1/brief/generate."""

    project_id: str = Field(..., min_length=1)
    project_title: str = Field(..., min_length=1)
    client_name: Optional[str] = None
    estimated_budget: Optional[str] = None
    target_timeline: Optional[str] = None
    original_client_message: str = ""
    developer_notes: Optional[str] = None
    requirements: List[ExtractedRequirement] = Field(default_factory=list)
    questions: List[RiskQuestionInput] = Field(default_factory=list)
    assumptions: List[DeveloperAssumption] = Field(default_factory=list)
    deliverables_checklist: List[DeliverableChecklistItem] = Field(default_factory=list)
    confirmed_requirements: List[str] = Field(default_factory=list)
    resolved_answers: List[ClientAnswerInput] = Field(default_factory=list)
    remaining_risks: List[str] = Field(default_factory=list)


class BriefOverviewSection(BaseModel):
    """Section 1: Project overview grounded in project inputs."""

    project_name: str
    client_name: str
    objective: str
    summary: str


class BriefRequirementEntry(BaseModel):
    """Verified confirmed requirement entry in the final project brief."""

    id: str
    title: str
    description: str
    category: RequirementCategory = "feature"
    source_quote: Optional[str] = None
    evidence_valid: bool = False


class BriefBudgetTimelineSection(BaseModel):
    """Section 7: Budget and timeline without invented dates or amounts."""

    budget: str
    timeline: str
    notes: str = ""


class BriefResponsibilitiesSection(BaseModel):
    """Section 8: Separated client and developer responsibilities."""

    client: List[str] = Field(default_factory=list)
    developer: List[str] = Field(default_factory=list)


class BriefApprovedDecision(BaseModel):
    """Section 9: Explicitly developer-approved client decision."""

    question_id: str
    related_requirement_id: str = ""
    question: str
    approved_answer: str
    developer_assumption: str = ""


class BriefPendingDecision(BaseModel):
    """Section 10: Unresolved, skipped, follow-up, or unapproved decision."""

    question_id: str
    related_requirement_id: str = ""
    question: str
    recorded_answer: str = ""
    resolution_status: ResolutionStatus
    developer_assumption: str = ""


class BriefGenerateResponse(BaseModel):
    """Structured 10-section response model for POST /api/v1/brief/generate."""

    status: Literal["ok"] = "ok"
    project_id: str
    project_overview: BriefOverviewSection
    confirmed_requirements: List[BriefRequirementEntry] = Field(default_factory=list)
    functional_requirements: List[str] = Field(default_factory=list)
    deliverables: List[str] = Field(default_factory=list)
    design_requirements: List[str] = Field(default_factory=list)
    technical_constraints: List[str] = Field(default_factory=list)
    budget_and_timeline: BriefBudgetTimelineSection
    responsibilities: BriefResponsibilitiesSection
    approved_decisions: List[BriefApprovedDecision] = Field(default_factory=list)
    pending_decisions: List[BriefPendingDecision] = Field(default_factory=list)
    suggested_checklist: List[DeliverableChecklistItem] = Field(default_factory=list)
    original_client_message: str = ""
    generated_at: datetime


class PhasePendingResponse(BaseModel):
    """Honest response returned by endpoints whose Phase 3/4 engines are not yet enabled."""

    status: Literal["not_implemented"] = "not_implemented"
    phase: str = "Phase 2 Foundation"
    endpoint: str
    detail: str
