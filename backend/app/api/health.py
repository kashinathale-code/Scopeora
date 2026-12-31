from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.models.schemas import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def get_health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return live backend health status and Phase 2 subsystem readiness."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.environment,
        timestamp=datetime.now(timezone.utc),
        phase="Phase 6 - QA Verified & Deployment Ready",
        engines={
            "gemini_adapter": "configured" if settings.is_gemini_configured else "awaiting_api_key",
            "evidence_validator": "active",
            "risk_engine": "active",
            "mismatch_engine": "active",
            "brief_engine": "active",
        },
        gemini_configured=settings.is_gemini_configured,
    )
