from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.health import router as health_router
from app.api.v1 import router as v1_router
from app.core.config import get_settings


def create_app() -> FastAPI:
    """Create and configure the Scopeora FastAPI application."""
    settings = get_settings()

    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Scopeora backend API - Ask What Is Expensive to Get Wrong.",
    )

    @application.middleware("http")
    async def enforce_request_size_limit(request: Request, call_next):
        max_bytes = settings.max_request_size_bytes
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                if int(content_length) > max_bytes:
                    return JSONResponse(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        content={
                            "status": "error",
                            "detail": f"Request payload exceeds maximum allowed size ({max_bytes} bytes).",
                        },
                    )
            except ValueError:
                return JSONResponse(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    content={"status": "error", "detail": "Invalid Content-Length header."},
                )

        body = await request.body()
        if len(body) > max_bytes:
            return JSONResponse(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                content={
                    "status": "error",
                    "detail": f"Request payload exceeds maximum allowed size ({max_bytes} bytes).",
                },
            )
        return await call_next(request)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Accept", "Origin"],
    )

    application.include_router(health_router)
    application.include_router(v1_router)

    return application


app = create_app()
