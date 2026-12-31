from datetime import datetime, timezone

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse

from app.core.config import Settings, get_settings
from app.engines.brief_engine import DeterministicBriefEngine
from app.engines.evidence_validator import EvidenceValidator
from app.engines.risk_engine import DeterministicRiskEngine
from app.models.schemas import (
    AnalyzeErrorResponse,
    AnalyzeRequest,
    AnalyzeResponse,
    BriefGenerateRequest,
    BriefGenerateResponse,
    RiskRecalculateRequest,
    RiskRecalculateResponse,
)
from app.services.gemini_adapter import (
    GeminiNotConfiguredError,
    GeminiProviderAdapter,
    GeminiResponseFormatError,
    GeminiUnavailableError,
)

router = APIRouter(prefix="/api/v1", tags=["Scopeora v1"])


def get_gemini_adapter(
    settings: Settings = Depends(get_settings),
) -> GeminiProviderAdapter:
    """Provide a GeminiProviderAdapter bound to current backend settings."""
    return GeminiProviderAdapter(settings=settings)


def get_evidence_validator() -> EvidenceValidator:
    """Provide an independent EvidenceValidator instance."""
    return EvidenceValidator()


def get_risk_engine() -> DeterministicRiskEngine:
    """Provide a pure Python DeterministicRiskEngine instance."""
    return DeterministicRiskEngine()


def get_brief_engine() -> DeterministicBriefEngine:
    """Provide a pure Python DeterministicBriefEngine instance."""
    return DeterministicBriefEngine()


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    responses={
        502: {"model": AnalyzeErrorResponse},
        503: {"model": AnalyzeErrorResponse},
    },
)
def analyze_project_requirements(
    payload: AnalyzeRequest,
    adapter: GeminiProviderAdapter = Depends(get_gemini_adapter),
    validator: EvidenceValidator = Depends(get_evidence_validator),
) -> AnalyzeResponse | JSONResponse:
    """Extract requirements with Gemini and validate source quotations in Python."""
    original_message = payload.client_messages

    try:
        raw_analysis = adapter.analyze_requirements(
            original_message,
            project_title=payload.project_title,
            client_name=payload.client_name,
            developer_notes=payload.developer_notes,
            assumptions=payload.assumptions,
        )
    except GeminiNotConfiguredError as exc:
        err = AnalyzeErrorResponse(
            error_code="gemini_not_configured",
            detail=str(exc),
            original_client_message=original_message,
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=err.model_dump(),
        )
    except GeminiUnavailableError as exc:
        err = AnalyzeErrorResponse(
            error_code="gemini_unavailable",
            detail=str(exc),
            original_client_message=original_message,
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=err.model_dump(),
        )
    except GeminiResponseFormatError as exc:
        err = AnalyzeErrorResponse(
            error_code="malformed_ai_response",
            detail=str(exc),
            original_client_message=original_message,
        )
        return JSONResponse(
            status_code=status.HTTP_502_BAD_GATEWAY,
            content=err.model_dump(),
        )

    confirmed, unclear, missing, questions, summary = validator.validate_analysis(
        raw_analysis,
        original_client_message=original_message,
    )

    return AnalyzeResponse(
        project_id=payload.project_id,
        project_title=payload.project_title,
        original_client_message=original_message,
        confirmed=confirmed,
        unclear=unclear,
        missing=missing,
        clarification_questions=questions,
        evidence_summary=summary,
        model_used=adapter.model_name,
        analyzed_at=datetime.now(timezone.utc),
    )


@router.post(
    "/risk/recalculate",
    response_model=RiskRecalculateResponse,
)
def recalculate_project_risk(
    payload: RiskRecalculateRequest,
    risk_engine: DeterministicRiskEngine = Depends(get_risk_engine),
) -> RiskRecalculateResponse:
    """Recalculate deterministic rework risk scores and Hours-at-Risk in pure Python."""
    return risk_engine.recalculate(
        project_id=payload.project_id,
        questions=payload.questions,
    )


@router.post(
    "/brief/generate",
    response_model=BriefGenerateResponse,
)
def generate_project_brief(
    payload: BriefGenerateRequest,
    brief_engine: DeterministicBriefEngine = Depends(get_brief_engine),
) -> BriefGenerateResponse:
    """Assemble deterministic final project brief grounded in saved project data."""
    return brief_engine.generate(payload)
