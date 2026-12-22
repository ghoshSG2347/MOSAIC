import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError, SQLAlchemyError

from app.api.routes.ai import router as ai_router
from app.api.routes.auth import router as auth_router
from app.api.routes.plans import router as plans_router
from app.api.routes.profile import router as profile_router
from app.api.routes.spaces import router as spaces_router
from app.core.config import settings
from app.db.session import check_database_connection

logger = logging.getLogger("mosaic.api")

app = FastAPI(title="MOSAIC API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


@app.exception_handler(OperationalError)
def handle_db_operational_error(_request: Request, exc: OperationalError) -> JSONResponse:
    logger.error("Database operational error: %s", type(exc).__name__)
    return JSONResponse(
        status_code=503,
        content={"detail": "Database service is temporarily unavailable. Please try again."},
    )


@app.exception_handler(SQLAlchemyError)
def handle_sqlalchemy_error(_request: Request, exc: SQLAlchemyError) -> JSONResponse:
    logger.error("Database error: %s", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "A database error occurred while processing your request."},
    )


app.include_router(auth_router)
app.include_router(ai_router)
app.include_router(plans_router)
app.include_router(profile_router)
app.include_router(spaces_router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "mosaic-api"}


@app.get("/api/health/db")
def health_db() -> dict[str, str]:
    info = check_database_connection()
    return {"status": "ok", **info}
