import logging
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.ai.client import generate_text
from app.ai.config import ai_config
from app.ai.prompts import AIMode, SYSTEM_PROMPTS
from app.ai.schemas import AIResponse, AIUsageInfo
from app.core.security import RateLimiter
from app.models.models import AIUsageRecord
from app.ai.usage import tracked_text

logger = logging.getLogger("mosaic.ai.usage")

# Simple per-user rate limiter (in-memory for single-process dev; replace with Redis in multi-worker prod)
ai_rate_limiter = RateLimiter(max_requests=20, window_seconds=60)


def _record_usage(
    db: Session | None,
    user_id: str,
    capability: AIMode,
    outcome: str,
    usage: dict[str, int | None] | None = None,
) -> None:
    """Persist a single AI usage record per user request (never per retry)."""
    if db is None:
        return
    try:
        record = AIUsageRecord(
            user_id=UUID(user_id),
            capability=capability,
            model=ai_config.model,
            prompt_tokens=usage.get("prompt_tokens") if usage else None,
            response_tokens=usage.get("response_tokens") if usage else None,
            total_tokens=usage.get("total_tokens") if usage else None,
            outcome=outcome,
        )
        db.add(record)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.error("Failed to persist AI usage record: %s", type(exc).__name__)


def run_ai_task(
    user_id: str,
    mode: AIMode,
    user_prompt: str,
    db: Session | None = None,
    user=None,
) -> AIResponse:
    if db is None or user is None:
        ai_rate_limiter.check(f"ai:{user_id}")
        system_instruction = SYSTEM_PROMPTS[mode]
        try:
            text, usage = generate_text(system_instruction, user_prompt)
        except HTTPException as exc:
            _record_usage(db, user_id, mode, f"error_{exc.status_code}", usage=None)
            raise
        except Exception:
            _record_usage(db, user_id, mode, "error_unexpected", usage=None)
            raise
        _record_usage(db, user_id, mode, "success", usage=usage)
        return AIResponse(mode=mode, model=ai_config.model, content=text, usage=AIUsageInfo(
            prompt_tokens=usage.get("prompt_tokens") or 0,
            response_tokens=usage.get("response_tokens") or 0,
            total_tokens=usage.get("total_tokens") or 0,
        ))
    system_instruction = SYSTEM_PROMPTS[mode]
    text, usage = tracked_text(db, user, mode, system_instruction, user_prompt)
    return AIResponse(
        mode=mode,
        model=ai_config.model,
        content=text,
        usage=AIUsageInfo(
            prompt_tokens=usage.get("prompt_tokens") or 0,
            response_tokens=usage.get("response_tokens") or 0,
            total_tokens=usage.get("total_tokens") or 0,
        ),
    )
