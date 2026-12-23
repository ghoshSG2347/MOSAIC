from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai.config import ai_config
from app.ai.orchestrator import run_ai_task
from app.ai.schemas import (
    AIConversationRequest,
    AIEvaluateRequest,
    AIExplainRequest,
    AIGenerateQuestionRequest,
    AIHintRequest,
    AIRecommendRequest,
    AIResponse,
    AIStatusResponse,
)
from app.api.deps import get_current_user, require_same_origin
from app.db.session import get_db
from app.models.models import User
from app.models.models import AIUsageRecord, LearningSpace
from app.core.config import settings
from app.ai.usage import provider_status
from app.ai.provider_schedule import GEMINI_QUOTA_TIMEZONE, next_gemini_daily_reset

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.get("/usage")
def get_ai_usage(
    period: str = Query(default="7d", pattern="^(today|7d|30d)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Return persisted usage owned by the authenticated user only."""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    start = today_start if period == "today" else now - timedelta(days=7 if period == "7d" else 30)
    rows = db.execute(select(AIUsageRecord).where(
        AIUsageRecord.user_id == current_user.id,
        AIUsageRecord.created_at >= start,
    ).order_by(AIUsageRecord.created_at)).scalars().all()
    recent = [r for r in rows if r.created_at >= today_start]
    rolling_start = now - timedelta(hours=24)
    rolling_rows = db.execute(select(AIUsageRecord).where(
        AIUsageRecord.user_id == current_user.id,
        AIUsageRecord.created_at >= rolling_start,
        AIUsageRecord.total_tokens.is_not(None),
    ).order_by(AIUsageRecord.created_at)).scalars().all()
    consumed = sum(r.total_tokens or 0 for r in rolling_rows)
    daily_limit = ai_config.daily_token_limit(current_user.plan)
    reset_at = (rolling_rows[0].created_at + timedelta(hours=24)) if rolling_rows else None
    space_count = db.execute(select(func.count(LearningSpace.id)).where(
        LearningSpace.user_id == current_user.id, LearningSpace.status == "active"
    )).scalar_one()

    daily: dict[str, dict[str, int]] = {}
    by_space: dict[str, dict[str, int]] = {}
    by_model: dict[str, dict[str, int]] = {}
    for row in rows:
        if row.total_tokens is None:
            continue
        key = row.created_at.astimezone(timezone.utc).date().isoformat()
        d = daily.setdefault(key, {"inputTokens": 0, "outputTokens": 0, "totalTokens": 0, "requests": 0})
        d["inputTokens"] += row.prompt_tokens or 0
        d["outputTokens"] += row.response_tokens or 0
        d["totalTokens"] += row.total_tokens or 0
        d["requests"] += 1
        space_key = str(row.learning_space_id) if row.learning_space_id else "general"
        space = by_space.setdefault(space_key, {"title": row.learning_space_title or "General MOSAIC use", "tokens": 0, "requests": 0})
        space["tokens"] += row.total_tokens or 0
        space["requests"] += 1
        model_key = f"{row.provider}:{row.model}"
        model = by_model.setdefault(model_key, {"provider": row.provider, "model": row.model, "tokens": 0, "requests": 0})
        model["tokens"] += row.total_tokens or 0
        model["requests"] += 1

    return {
        "period": period,
        "generatedAt": now.isoformat(),
        "today": {
            "inputTokens": sum(r.prompt_tokens or 0 for r in recent),
            "outputTokens": sum(r.response_tokens or 0 for r in recent),
            "totalTokens": sum(r.total_tokens or 0 for r in recent),
            "requests": len(recent),
            "unavailableUsageRequests": sum(1 for r in recent if not r.usage_available),
        },
        "allowance": {
            "plan": current_user.plan,
            "dailyTokenLimit": daily_limit,
            "tokensUsed": consumed,
            "tokensRemaining": max(0, daily_limit - consumed),
            "usagePercent": min(100, round(consumed * 100 / daily_limit)) if daily_limit else None,
            "window": "rolling-24-hours",
            "resetAt": reset_at.isoformat() if reset_at else None,
            "requestsPerMinute": settings.ai_requests_per_minute,
            "maxConcurrentRequestsPerProcess": settings.ai_max_concurrent_requests,
            "maxInputTokensPerRequest": ai_config.input_token_limit(current_user.plan),
            "maxOutputTokensPerRequest": ai_config.output_token_limit(current_user.plan),
        },
        "spaces": {"currentActive": int(space_count or 0), "maximumActive": settings.free_max_learning_spaces if current_user.plan == "free" else None},
        "provider": {
            "name": "Google Gemini",
            "model": ai_config.model,
            "configured": ai_config.is_configured,
            "status": provider_status(),
            "googleQuotaRemaining": None,
            "quotaAvailability": "unknown",
            "resetAt": next_gemini_daily_reset(now).isoformat(),
            "resetTimezone": GEMINI_QUOTA_TIMEZONE,
            "globalSafetyLimitConfigured": settings.provider_safety_tokens_24h > 0,
        },
        "history": {
            "daily": [{"date": k, **v} for k, v in sorted(daily.items())],
            "bySpace": list(by_space.values()),
            "byModel": list(by_model.values()),
        },
    }


@router.get("/status", response_model=AIStatusResponse)
def ai_status(_current_user: User = Depends(get_current_user)) -> AIStatusResponse:
    return AIStatusResponse(
        configured=ai_config.is_configured,
        model=ai_config.model,
    )


@router.post(
    "/explain",
    response_model=AIResponse,
    dependencies=[Depends(require_same_origin)],
)
def explain_concept(
    payload: AIExplainRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIResponse:
    prompt = f"Topic: {payload.topic}\nLearner level: {payload.level}"
    if payload.question.strip():
        prompt += f"\nSpecific question: {payload.question.strip()}"
    return run_ai_task(str(current_user.id), "concept_explainer", prompt, db=db, user=current_user)


@router.post(
    "/hint",
    response_model=AIResponse,
    dependencies=[Depends(require_same_origin)],
)
def get_hint(
    payload: AIHintRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIResponse:
    prompt = (
        f"Problem: {payload.problem}\n"
        f"Requested hint level (1=gentle nudge, 3=strong step): {payload.hint_level}"
    )
    if payload.learner_attempt.strip():
        prompt += f"\nLearner's current attempt: {payload.learner_attempt.strip()}"
    return run_ai_task(str(current_user.id), "socratic_tutor", prompt, db=db, user=current_user)


@router.post(
    "/generate-question",
    response_model=AIResponse,
    dependencies=[Depends(require_same_origin)],
)
def generate_question(
    payload: AIGenerateQuestionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIResponse:
    prompt = f"Topic: {payload.topic}\nDifficulty: {payload.difficulty}"
    if payload.context.strip():
        prompt += f"\nContext: {payload.context.strip()}"
    return run_ai_task(str(current_user.id), "problem_generator", prompt, db=db, user=current_user)


@router.post(
    "/evaluate",
    response_model=AIResponse,
    dependencies=[Depends(require_same_origin)],
)
def evaluate_answer(
    payload: AIEvaluateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIResponse:
    prompt = (
        f"Problem: {payload.problem}\n"
        f"Learner's answer: {payload.learner_answer}"
    )
    if payload.topic.strip():
        prompt = f"Topic: {payload.topic.strip()}\n" + prompt
    return run_ai_task(str(current_user.id), "answer_evaluator", prompt, db=db, user=current_user)


@router.post(
    "/recommend",
    response_model=AIResponse,
    dependencies=[Depends(require_same_origin)],
)
def recommend_next(
    payload: AIRecommendRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIResponse:
    prompt = f"Topic: {payload.topic}"
    if payload.current_progress.strip():
        prompt += f"\nCurrent progress: {payload.current_progress.strip()}"
    if payload.goal.strip():
        prompt += f"\nLearner goal: {payload.goal.strip()}"
    return run_ai_task(str(current_user.id), "learning_guide", prompt, db=db, user=current_user)


@router.post(
    "/conversation",
    response_model=AIResponse,
    dependencies=[Depends(require_same_origin)],
)
def conversation(
    payload: AIConversationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIResponse:
    prompt = payload.message.strip()
    if payload.topic.strip():
        prompt = f"Topic context: {payload.topic.strip()}\n\n{prompt}"
    return run_ai_task(str(current_user.id), payload.mode, prompt, db=db, user=current_user)
