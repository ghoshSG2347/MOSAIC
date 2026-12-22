from fastapi import APIRouter, Depends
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

router = APIRouter(prefix="/api/ai", tags=["ai"])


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
    return run_ai_task(str(current_user.id), "concept_explainer", prompt, db=db)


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
    return run_ai_task(str(current_user.id), "socratic_tutor", prompt, db=db)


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
    return run_ai_task(str(current_user.id), "problem_generator", prompt, db=db)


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
    return run_ai_task(str(current_user.id), "answer_evaluator", prompt, db=db)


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
    return run_ai_task(str(current_user.id), "learning_guide", prompt, db=db)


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
    return run_ai_task(str(current_user.id), payload.mode, prompt, db=db)
