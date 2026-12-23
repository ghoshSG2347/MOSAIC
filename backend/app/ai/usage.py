"""Authenticated AI request guards and durable usage accounting."""
from __future__ import annotations

import logging
import hashlib
import threading
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, TypeVar

from fastapi import HTTPException
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.ai.client import _get_genai_client, _map_exception_to_http, generate_json, generate_text
from app.ai.config import ai_config
from app.core.config import settings
from app.core.security import RateLimiter
from app.models.models import AIUsageRecord, LearningSpace, User

logger = logging.getLogger("mosaic.ai.accounting")
_rate_limiter = RateLimiter(max_requests=settings.ai_requests_per_minute, window_seconds=60)
_slots = threading.BoundedSemaphore(max(1, settings.ai_max_concurrent_requests))
_provider_blocked_until: datetime | None = None
_provider_status = "unknown"
T = TypeVar("T")


def provider_status() -> str:
    return _provider_status if ai_config.is_configured else "unknown"


def _window_start() -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=24)


def _user_consumption(db: Session, user_id: Any, start: datetime) -> int:
    value = db.execute(select(func.coalesce(func.sum(AIUsageRecord.total_tokens), 0)).where(
        AIUsageRecord.user_id == user_id,
        AIUsageRecord.created_at >= start,
        AIUsageRecord.total_tokens.is_not(None),
    )).scalar_one()
    return int(value or 0)


def _check_preflight(db: Session, user: User, system_instruction: str, prompt: str, output_limit: int) -> int:
    global _provider_blocked_until, _provider_status
    now = datetime.now(timezone.utc)
    if _provider_blocked_until and _provider_blocked_until > now:
        raise HTTPException(status_code=503, detail="The AI provider is temporarily unavailable. Please try again shortly.")
    if not ai_config.is_configured:
        raise HTTPException(status_code=503, detail="AI is not configured on the server.")
    _rate_limiter.check(f"ai:{user.id}")
    if not _slots.acquire(blocking=False):
        raise HTTPException(status_code=429, detail="MOSAIC is handling the maximum number of AI requests. Please retry shortly.")
    try:
        client = _get_genai_client()
        try:
            count = client.models.count_tokens(
                model=ai_config.model,
                contents=f"{system_instruction}\n\n{prompt}",
            )
        except Exception as exc:
            mapped = _map_exception_to_http(exc)
            if mapped.status_code == 429:
                _provider_status = "rate-limited"
                _provider_blocked_until = now + timedelta(seconds=30)
            elif mapped.status_code == 503:
                _provider_status = "unknown"
                _provider_blocked_until = now + timedelta(seconds=30)
            raise mapped
        input_tokens = getattr(count, "total_tokens", None)
        if not isinstance(input_tokens, int):
            raise HTTPException(status_code=503, detail="Gemini did not provide a token count for this request, so it cannot be safely admitted.")
        limit = ai_config.input_token_limit(user.plan)
        if input_tokens > limit:
            raise HTTPException(status_code=413, detail=f"This request needs {input_tokens:,} input tokens; your plan allows {limit:,} per request.")
        output_max = ai_config.output_token_limit(user.plan)
        if output_limit > output_max:
            raise HTTPException(status_code=413, detail=f"This request allows up to {output_limit:,} output tokens; your plan allows {output_max:,} per request.")
        daily_limit = ai_config.daily_token_limit(user.plan)
        consumed = _user_consumption(db, user.id, _window_start())
        if consumed + input_tokens + output_limit > daily_limit:
            raise HTTPException(status_code=429, detail=f"Your MOSAIC 24-hour AI allowance is used. It resets as recorded usage ages out; view the Usage page for the reset time.")
        global_limit = settings.provider_safety_tokens_24h
        if global_limit > 0:
            # Hold a database-wide transaction lock through usage commit so
            # simultaneous workers cannot all pass the shared safety threshold.
            db.execute(text("SELECT pg_advisory_xact_lock(741852963)"))
            provider_usage = db.execute(select(func.coalesce(func.sum(AIUsageRecord.total_tokens), 0)).where(
                AIUsageRecord.created_at >= _window_start(), AIUsageRecord.provider == "google-gemini",
                AIUsageRecord.total_tokens.is_not(None),
            )).scalar_one()
            if int(provider_usage or 0) + input_tokens + output_limit > global_limit:
                raise HTTPException(status_code=503, detail="MOSAIC's configured shared-provider safety threshold has been reached. Please try again later.")
        return input_tokens
    except Exception:
        _slots.release()
        raise


def _record(db: Session, user: User, capability: str, request_id: str, status: str,
            usage: dict[str, int | None] | None, space_id: Any = None, error: str | None = None,
            fingerprint: str | None = None) -> None:
    metadata = {k: v for k, v in (usage or {}).items() if k not in {"prompt_tokens", "response_tokens", "total_tokens"} and v is not None}
    space_title = None
    if space_id is not None:
        space_title = db.execute(select(LearningSpace.title).where(
            LearningSpace.id == space_id, LearningSpace.user_id == user.id
        )).scalar_one_or_none()
    row = AIUsageRecord(
        user_id=user.id, learning_space_id=space_id, learning_space_title=space_title, capability=capability,
        provider="google-gemini", model=ai_config.model, request_id=request_id,
        prompt_fingerprint=fingerprint,
        prompt_tokens=(usage or {}).get("prompt_tokens"),
        response_tokens=(usage or {}).get("response_tokens"),
        total_tokens=(usage or {}).get("total_tokens"), outcome="success" if status == "success" else status,
        status=status, usage_available=bool(usage and usage.get("total_tokens") is not None),
        error_message=error[:500] if error else None, usage_metadata=metadata,
    )
    db.add(row)
    try:
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Unable to persist AI usage record; request id %s", request_id)
        raise HTTPException(status_code=503, detail="AI usage could not be safely recorded. Please retry later.")


def _run(db: Session, user: User, capability: str, system_instruction: str, prompt: str,
         call: Callable[[], tuple[T, dict[str, int | None]]], space_id: Any = None) -> tuple[T, dict[str, int | None]]:
    request_id = str(uuid.uuid4())
    fingerprint = hashlib.sha256(f"{capability}\0{system_instruction}\0{prompt}".encode()).hexdigest()
    duplicate_since = datetime.now(timezone.utc) - timedelta(seconds=15)
    # Serialize a user's identical submissions across workers until the first
    # request's usage row commits.
    db.execute(select(User.id).where(User.id == user.id).with_for_update()).scalar_one()
    duplicate = db.execute(select(AIUsageRecord.id).where(
        AIUsageRecord.user_id == user.id, AIUsageRecord.prompt_fingerprint == fingerprint,
        AIUsageRecord.status == "success", AIUsageRecord.created_at >= duplicate_since,
    ).limit(1)).scalar_one_or_none()
    if duplicate:
        raise HTTPException(status_code=409, detail="An identical AI request just completed. Please wait before submitting it again.")
    output_limit = ai_config.output_token_limit(user.plan)
    _check_preflight(db, user, system_instruction, prompt, output_limit)
    try:
        try:
            result, usage = call()
        except HTTPException as exc:
            global _provider_status
            if exc.status_code in (429, 503):
                global _provider_blocked_until
                _provider_blocked_until = datetime.now(timezone.utc) + timedelta(seconds=30)
            _provider_status = "rate-limited" if exc.status_code == 429 else "unknown"
            _record(db, user, capability, request_id, "error", getattr(exc, "usage", None), space_id, str(exc.detail), fingerprint)
            raise
        except Exception as exc:
            _record(db, user, capability, request_id, "error", None, space_id, type(exc).__name__, fingerprint)
            raise
        _record(db, user, capability, request_id, "success", usage, space_id, fingerprint=fingerprint)
        _provider_status = "available"
        return result, usage
    finally:
        _slots.release()


def tracked_text(db: Session, user: User, capability: str, system_instruction: str, prompt: str,
                 *, space_id: Any = None, temperature: float = 0.4, max_output_tokens: int | None = None) -> tuple[str, dict[str, int | None]]:
    effective = min(max_output_tokens or ai_config.output_token_limit(user.plan), ai_config.output_token_limit(user.plan))
    return _run(db, user, capability, system_instruction, prompt,
        lambda: generate_text(system_instruction, prompt, temperature=temperature, max_output_tokens=effective), space_id)


def tracked_json(db: Session, user: User, capability: str, system_instruction: str, prompt: str,
                 *, space_id: Any = None, temperature: float = 0.25, max_output_tokens: int = 4096,
                 request_timeout_seconds: float = 20, total_timeout_seconds: float = 30) -> tuple[dict[str, Any], dict[str, int | None]]:
    effective = min(max_output_tokens, ai_config.output_token_limit(user.plan))
    return _run(db, user, capability, system_instruction, prompt,
        lambda: generate_json(system_instruction, prompt, temperature=temperature,
            request_timeout_seconds=request_timeout_seconds, total_timeout_seconds=total_timeout_seconds,
            max_output_tokens=effective), space_id)
