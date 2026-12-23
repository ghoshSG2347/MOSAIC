from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, desc, func, select
from sqlalchemy.orm import Session, selectinload

from app.ai.usage import tracked_text
from app.core.config import settings
from app.ai.config import ai_config
from app.api.deps import get_current_user, require_same_origin
from app.db.session import get_db
from app.learning.curriculum_builder import (
    build_curriculum,
    build_initial_challenges_and_assessments,
    compute_adaptive_path,
    expand_curriculum_safely,
    infer_default_experiment_kind,
    project_curriculum_to_concepts,
)
from app.learning.goal_analyzer import analyze_goal
from app.learning.lesson_generator import generate_topic_lesson
from app.learning.schemas import (
    CurriculumDocument,
    CurriculumTopic,
    GoalAnalysis,
    TopicProgressState,
)
from app.models.models import (
    ActivityEntry,
    AssessmentResponse,
    ChallengeAttempt,
    LearningSpace,
    TopicLessonRecord,
    User,
)

router = APIRouter(tags=["learning-spaces"])

ALLOWED_SPACE_STATUSES = {"active", "completed", "archived"}
ALLOWED_CONCEPT_STATUSES = {
    "not-started",
    "ready",
    "in-progress",
    "understood",
    "needs-practice",
    "completed",
}
ALLOWED_ADAPTIVE_STATUSES = {
    "not-started",
    "ready",
    "in-progress",
    "mastered",
    "needs-revision",
    "skipped",
}
ALLOWED_EXPERIMENT_KINDS = {
    "api-lab",
    "distribution-lab",
    "tradeoff-lab",
    "dialogue-lab",
    "sorting-lab",
    "binary-search-lab",
    "stack-lab",
    "linked-list-lab",
    "recursion-lab",
    "calculus-graph-lab",
}
ALLOWED_STYLES = {"intuition-first", "structured", "example-led", "concise"}
ALLOWED_OUTCOMES = {"needs-revision", "partial", "demonstrated"}


class AnalyzeGoalRequest(BaseModel):
    goal: str = Field(min_length=2, max_length=2000)
    subjectHint: str = Field(default="", max_length=120)
    familiarity: str = Field(default="", max_length=64)


class CreateSpaceRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    subject: str = Field(default="General", max_length=120)
    goal: str = Field(default="", max_length=2000)
    familiarity: str = Field(default="Getting started", max_length=64)
    explanationStyle: str = Field(default="intuition-first", max_length=32)
    experimentKind: str = Field(default="", max_length=32)
    clarificationAnswer: str = Field(default="", max_length=1000)


class ExpandCurriculumRequest(BaseModel):
    instruction: str = Field(min_length=4, max_length=1000)


class SelectTrackRequest(BaseModel):
    trackId: str | None = Field(default=None, max_length=128)


class TopicProgressUpdateRequest(BaseModel):
    status: str
    skipReason: str | None = Field(default=None, max_length=400)
    notes: str | None = Field(default=None, max_length=2000)


class GenerateLessonRequest(BaseModel):
    regenerate: bool = False


class SpaceTutorRequest(BaseModel):
    message: str = Field(min_length=1, max_length=3000)
    topicId: str | None = Field(default=None, max_length=128)
    mode: str = Field(default="socratic", max_length=32)


class UpdateSpaceRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    subject: str | None = Field(default=None, max_length=120)
    goal: str | None = Field(default=None, max_length=2000)
    familiarity: str | None = Field(default=None, max_length=64)
    explanationStyle: str | None = Field(default=None, max_length=32)
    status: str | None = Field(default=None, max_length=32)
    overviewNote: str | None = Field(default=None, max_length=2000)


class ConceptStatusUpdateRequest(BaseModel):
    status: str


class CreateAttemptRequest(BaseModel):
    response: str = Field(min_length=1, max_length=4000)
    hintUsedCount: int = Field(default=0, ge=0, le=20)


class RecordAssessmentRequest(BaseModel):
    optionId: str = Field(min_length=1, max_length=128)


def _format_relative(dt: datetime | None) -> str:
    if dt is None:
        return "Just now"
    now = datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    delta = now - dt
    secs = max(0, int(delta.total_seconds()))
    if secs < 60:
        return "Just now"
    if secs < 3600:
        m = secs // 60
        return f"{m}m ago"
    if secs < 86400:
        h = secs // 3600
        return f"{h}h ago"
    return dt.strftime("%b %d, %Y")


def _default_space_content(space_id: str, title: str) -> dict[str, Any]:
    return {
        "overview_note": (
            "This Learning Space starts with a foundational route you can reshape as you "
            "explore concepts and test your understanding."
        ),
        "uncertain_areas": [
            "Initial concepts have not yet been tested with practical exercises."
        ],
        "concepts": [
            {
                "id": f"{space_id}-c1",
                "title": f"Foundations of {title}",
                "shortLabel": "Foundations",
                "summary": "Clarify core vocabulary, boundaries, and the main questions this subject answers.",
                "status": "ready",
                "x": 18,
                "y": 50,
                "connections": [f"{space_id}-c2", f"{space_id}-c3"],
                "estimatedStage": "Foundation",
                "isSuggestedNext": True,
                "explanation": [
                    "Every subject becomes easier to navigate once you establish what problem it solves and which core mental models govern it.",
                    "Use this node to orient yourself before branching into applied mechanisms or trade-offs.",
                ],
                "keyExample": {
                    "label": "Framing prompt",
                    "content": f'What is one real-world situation where "{title}" changes how you reason or decide?',
                    "note": "Connecting concepts to concrete goals keeps learning grounded.",
                },
                "relatedQuestions": [
                    f"Which assumptions sit underneath {title}?",
                    "What common misconception trips up beginners first?",
                ],
            },
            {
                "id": f"{space_id}-c2",
                "title": "Key Relationships & Mechanisms",
                "shortLabel": "Mechanisms",
                "summary": "Trace how the moving parts interact when conditions change.",
                "status": "not-started",
                "x": 50,
                "y": 28,
                "connections": [f"{space_id}-c4"],
                "estimatedStage": "Core structure",
                "explanation": [
                    "Move beyond definitions to map cause, effect, and the tensions between competing priorities.",
                ],
                "keyExample": {
                    "label": "Exploration cue",
                    "content": 'Pick one variable or rule and ask: "If this doubled or vanished, what breaks first?"',
                    "note": "Edge cases reveal structure faster than happy paths.",
                },
                "relatedQuestions": [
                    "Which concept here is most frequently confused with another?"
                ],
            },
            {
                "id": f"{space_id}-c3",
                "title": "Concrete Examples & Counterexamples",
                "shortLabel": "Examples",
                "summary": "Compare cases where the concept holds cleanly against cases where it stretches or fails.",
                "status": "not-started",
                "x": 50,
                "y": 74,
                "connections": [f"{space_id}-c4"],
                "estimatedStage": "Core structure",
                "explanation": [
                    "Studying counterexamples sharpens judgment far faster than repeating tidy textbook examples.",
                ],
                "keyExample": {
                    "label": "Contrast exercise",
                    "content": "Compare one typical scenario with one boundary scenario side by side.",
                    "note": "Good intuition comes from noticing differences.",
                },
                "relatedQuestions": [
                    "What distinguishes a surface similarity from a structural one?"
                ],
            },
            {
                "id": f"{space_id}-c4",
                "title": "Independent Application",
                "shortLabel": "Application",
                "summary": "Apply your understanding to an unfamiliar prompt without leaning on hints.",
                "status": "not-started",
                "x": 82,
                "y": 50,
                "connections": [],
                "estimatedStage": "Synthesis",
                "explanation": [
                    "True progress becomes visible when you can diagnose, explain, or design something new on your own.",
                ],
                "keyExample": {
                    "label": "Synthesis prompt",
                    "content": "Explain this topic clearly to someone who has practical curiosity but no jargon background.",
                    "note": "Clarity in your own words reveals remaining gaps immediately.",
                },
                "relatedQuestions": [
                    "Where did you hesitate when explaining this aloud?"
                ],
            },
        ],
        "challenges": [
            {
                "id": f"{space_id}-ch1",
                "conceptId": f"{space_id}-c1",
                "title": "Frame the core problem in your own words",
                "prompt": f'Without using textbook slogans, describe what "{title}" helps someone understand, predict, or solve.',
                "placeholder": "Write a concise explanation in your own words…",
                "hints": [
                    "Picture explaining it to a curious friend who has never studied this field."
                ],
                "sampleKeywords": [
                    "problem",
                    "because",
                    "example",
                    "system",
                    "helps",
                    "understand",
                ],
                "guidedFeedback": {
                    "strong": (
                        "Strong start. Putting the core idea in plain language surfaces your "
                        "current mental model and gives us a clean baseline to build on."
                    ),
                    "partial": (
                        "Good beginning. Try anchoring your explanation with one concrete "
                        "scenario so the abstraction feels tangible."
                    ),
                    "revise": (
                        "Keep it even simpler — focus on one tangible situation where this topic matters."
                    ),
                },
                "nextStep": "Inspect the interactive Experiment tab to test how inputs influence outcomes.",
                "attempts": [],
            }
        ],
        "assessments": [
            {
                "id": f"{space_id}-q1",
                "conceptId": f"{space_id}-c1",
                "type": "diagnostic",
                "prompt": f'Which learning signal best shows you genuinely understand "{title}"?',
                "options": [
                    {
                        "id": "opt-a",
                        "label": "Re-reading a neat summary without pausing",
                        "rationale": "Familiarity feels smooth, yet often masks gaps when faced with a novel problem.",
                    },
                    {
                        "id": "opt-b",
                        "label": "Explaining it clearly and applying it to a slightly unfamiliar case",
                        "rationale": "Correct — transfer to a new situation reveals real understanding.",
                    },
                ],
                "correctOptionId": "opt-b",
            }
        ],
    }


def _serialize_space(space: LearningSpace) -> dict[str, Any]:
    # Group persisted ChallengeAttempt rows by challenge_id (newest first)
    attempts_by_ch: dict[str, list[dict[str, Any]]] = {}
    for att in sorted(
        space.challenge_attempts or [],
        key=lambda a: a.created_at,
        reverse=True,
    ):
        attempts_by_ch.setdefault(att.challenge_id, []).append(
            {
                "id": str(att.id),
                "timestamp": _format_relative(att.created_at),
                "response": att.response,
                "feedback": att.feedback,
                "hintUsedCount": att.hint_used_count,
                "outcome": att.outcome,
            }
        )

    challenges_out = []
    for ch in space.challenges or []:
        ch_copy = dict(ch)
        ch_copy["attempts"] = attempts_by_ch.get(ch_copy.get("id", ""), [])
        challenges_out.append(ch_copy)

    return {
        "id": str(space.id),
        "title": space.title,
        "subject": space.subject,
        "goal": space.goal,
        "familiarity": space.familiarity,
        "explanationStyle": space.explanation_style,
        "status": space.status,
        "lastActivity": f"Updated {_format_relative(space.updated_at)}",
        "experimentKind": space.experiment_kind,
        "overviewNote": space.overview_note,
        "concepts": list(space.concepts or []),
        "challenges": challenges_out,
        "assessments": list(space.assessments or []),
        "demonstratedSkills": list(space.demonstrated_skills or []),
        "uncertainAreas": list(space.uncertain_areas or []),
        "completedAssessmentIds": dict(space.completed_assessment_ids or {}),
        "goalAnalysis": space.goal_analysis,
        "curriculum": space.curriculum,
        "learningPath": dict(space.learning_path or {}),
        "selectedTrackId": space.selected_track_id,
        "curriculumVersion": space.curriculum_version or 1,
        "generatedLessonTopicIds": [
            rec.topic_id for rec in (space.topic_lessons or [])
        ],
    }


def _get_owned_space(
    db: Session, space_id: str, user_id: UUID, *, with_attempts: bool = True
) -> LearningSpace:
    """Strictly load a LearningSpace owned by user_id. Returns 404 on invalid UUID, missing, or foreign record."""
    try:
        parsed_id = UUID(space_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Learning Space not found.",
        )

    stmt = select(LearningSpace).where(
        LearningSpace.id == parsed_id,
        LearningSpace.user_id == user_id,
    )
    if with_attempts:
        stmt = stmt.options(
            selectinload(LearningSpace.challenge_attempts),
            selectinload(LearningSpace.topic_lessons),
        )

    space = db.execute(stmt).scalar_one_or_none()
    if space is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Learning Space not found.",
        )
    return space


def _log_activity(
    db: Session,
    user_id: UUID,
    space_id: UUID | None,
    space_title: str,
    action: str,
    detail: str,
    kind: str = "system",
) -> None:
    db.add(
        ActivityEntry(
            user_id=user_id,
            space_id=space_id,
            space_title=space_title[:200],
            action=action[:120],
            detail=detail[:1000],
            kind=kind,
        )
    )


@router.get("/api/spaces")
def list_spaces(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    stmt = (
        select(LearningSpace)
        .options(
            selectinload(LearningSpace.challenge_attempts),
            selectinload(LearningSpace.topic_lessons),
        )
        .where(LearningSpace.user_id == current_user.id)
        .order_by(desc(LearningSpace.updated_at))
    )
    spaces = db.execute(stmt).scalars().all()
    return [_serialize_space(s) for s in spaces]


@router.post(
    "/api/spaces/analyze-goal",
    dependencies=[Depends(require_same_origin)],
)
def analyze_learning_goal(
    payload: AnalyzeGoalRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Analyze a learner's goal before creating a Learning Space."""
    analysis = analyze_goal(
        payload.goal.strip(),
        subject_hint=payload.subjectHint.strip(),
        familiarity=payload.familiarity.strip(),
        use_ai=ai_config.is_configured,
        db=db,
        user=current_user,
    )
    return analysis.model_dump()


@router.post(
    "/api/spaces",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def create_space(
    payload: CreateSpaceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if current_user.plan == "free":
        db.execute(select(User.id).where(User.id == current_user.id).with_for_update()).scalar_one()
        active_count = db.execute(select(func.count(LearningSpace.id)).where(
            LearningSpace.user_id == current_user.id, LearningSpace.status == "active"
        )).scalar_one()
        if int(active_count or 0) >= settings.free_max_learning_spaces:
            raise HTTPException(status_code=403, detail=f"Free plan allows {settings.free_max_learning_spaces} active Learning Spaces. Archive or delete a space, or choose another plan.")
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Learning Space title is required.")

    style = payload.explanationStyle if payload.explanationStyle in ALLOWED_STYLES else "intuition-first"
    raw_goal = payload.goal.strip()
    if payload.clarificationAnswer.strip():
        raw_goal = f"{raw_goal} ({payload.clarificationAnswer.strip()})".strip()
    goal_text = raw_goal or f"Master {title} with strong conceptual understanding and independent problem-solving skill."
    subject = payload.subject.strip() or "General"
    familiarity = payload.familiarity.strip() or "Getting started"

    # Subject-aware goal understanding & hierarchical curriculum construction
    analysis = analyze_goal(
        goal_text if raw_goal else f"{title}. {goal_text}",
        subject_hint=subject if subject.lower() != "general" else "",
        familiarity=familiarity,
        # Creating a space is a local/persisted operation. AI goal analysis is
        # available through the explicit Analyze action before creation.
        use_ai=False,
    )
    curriculum_doc = build_curriculum(analysis, use_ai_for_unblueprinted=False)
    learning_path = compute_adaptive_path(curriculum_doc, existing_path={})
    projected_concepts = project_curriculum_to_concepts(curriculum_doc, learning_path)

    space_uuid = uuid4()
    challenges, assessments = build_initial_challenges_and_assessments(
        str(space_uuid), curriculum_doc, analysis
    )

    exp_kind = (
        payload.experimentKind
        if payload.experimentKind in ALLOWED_EXPERIMENT_KINDS
        else infer_default_experiment_kind(curriculum_doc)
    )
    resolved_subject = analysis.subject_domain if subject.lower() in ("general", "personal focus") else subject
    overview_note = (
        f"{curriculum_doc.scope_summary} "
        f"({curriculum_doc.validation_report.total_modules} modules, "
        f"{curriculum_doc.validation_report.total_topics} core topics"
        + (
            f", {curriculum_doc.validation_report.optional_tracks} optional application tracks"
            if curriculum_doc.validation_report.optional_tracks
            else ""
        )
        + f" · {curriculum_doc.completeness_status.replace('-', ' ')})."
    )
    uncertain_areas = [
        "Core topics have not yet been verified through topic lessons, practice, or assessments."
    ]
    if analysis.prerequisites:
        uncertain_areas.append(
            f"Verify prerequisites: {', '.join(analysis.prerequisites[:4])}."
        )

    space = LearningSpace(
        id=space_uuid,
        user_id=current_user.id,
        title=title,
        subject=resolved_subject[:120],
        goal=goal_text,
        familiarity=familiarity,
        explanation_style=style,
        experiment_kind=exp_kind,
        overview_note=overview_note,
        status="active",
        concepts=projected_concepts,
        challenges=challenges,
        assessments=assessments,
        demonstrated_skills=[],
        uncertain_areas=uncertain_areas,
        completed_assessment_ids={},
        goal_analysis=analysis.model_dump(),
        curriculum=curriculum_doc.model_dump(),
        learning_path=learning_path,
        selected_track_id=None,
        curriculum_version=1,
    )
    db.add(space)
    db.flush()
    _log_activity(
        db,
        current_user.id,
        space.id,
        title,
        "Created Learning Space",
        f"Goal set: {goal_text[:72]}{'…' if len(goal_text) > 72 else ''}",
        kind="system",
    )
    db.commit()
    db.refresh(space)
    return _serialize_space(space)


@router.get("/api/spaces/{space_id}")
def get_space(
    space_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    space = _get_owned_space(db, space_id, current_user.id)
    return _serialize_space(space)


@router.patch(
    "/api/spaces/{space_id}",
    dependencies=[Depends(require_same_origin)],
)
def update_space(
    space_id: str,
    payload: UpdateSpaceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    space = _get_owned_space(db, space_id, current_user.id)

    if payload.title is not None:
        cleaned = payload.title.strip()
        if not cleaned:
            raise HTTPException(status_code=400, detail="Title cannot be empty.")
        if cleaned != space.title:
            space.title = cleaned
            _log_activity(
                db,
                current_user.id,
                space.id,
                cleaned,
                "Renamed Learning Space",
                f'Updated title to "{cleaned}"',
                kind="system",
            )

    if payload.subject is not None:
        space.subject = payload.subject.strip() or space.subject
    if payload.goal is not None:
        space.goal = payload.goal.strip()
    if payload.familiarity is not None:
        space.familiarity = payload.familiarity.strip()
    if payload.overviewNote is not None:
        space.overview_note = payload.overviewNote.strip()

    if payload.explanationStyle is not None:
        if payload.explanationStyle not in ALLOWED_STYLES:
            raise HTTPException(status_code=400, detail="Invalid explanation style.")
        space.explanation_style = payload.explanationStyle

    if payload.status is not None:
        if payload.status not in ALLOWED_SPACE_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid space status.")
        if current_user.plan == "free" and payload.status == "active" and space.status != "active":
            db.execute(select(User.id).where(User.id == current_user.id).with_for_update()).scalar_one()
            active_count = db.execute(select(func.count(LearningSpace.id)).where(
                LearningSpace.user_id == current_user.id, LearningSpace.status == "active"
            )).scalar_one()
            if int(active_count or 0) >= settings.free_max_learning_spaces:
                raise HTTPException(status_code=403, detail=f"Free plan allows {settings.free_max_learning_spaces} active Learning Spaces. Archive or delete an active space first.")
        space.status = payload.status

    space.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(space)
    return _serialize_space(space)


@router.delete(
    "/api/spaces/{space_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_same_origin)],
)
def delete_space(
    space_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    space = _get_owned_space(db, space_id, current_user.id, with_attempts=False)
    db.delete(space)
    db.commit()


@router.delete(
    "/api/spaces",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_same_origin)],
)
def delete_all_my_spaces(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete ONLY the authenticated user's own Learning Spaces."""
    db.execute(delete(LearningSpace).where(LearningSpace.user_id == current_user.id))
    db.commit()


@router.patch(
    "/api/spaces/{space_id}/concepts/{concept_id}",
    dependencies=[Depends(require_same_origin)],
)
def update_concept_status(
    space_id: str,
    concept_id: str,
    payload: ConceptStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if payload.status not in ALLOWED_CONCEPT_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid concept status.")

    space = _get_owned_space(db, space_id, current_user.id)
    concepts = list(space.concepts or [])
    target = None
    updated_concepts = []
    for node in concepts:
        if node.get("id") == concept_id:
            target = dict(node)
            target["status"] = payload.status
            updated_concepts.append(target)
        else:
            updated_concepts.append(node)

    if target is None:
        raise HTTPException(status_code=404, detail="Concept not found.")

    space.concepts = updated_concepts
    space.updated_at = datetime.now(timezone.utc)
    _log_activity(
        db,
        current_user.id,
        space.id,
        space.title,
        "Updated concept status",
        f'{target.get("title", concept_id)} marked as {payload.status.replace("-", " ")}',
        kind="learn",
    )
    db.commit()
    db.refresh(space)
    return _serialize_space(space)


@router.post(
    "/api/spaces/{space_id}/challenges/{challenge_id}/attempts",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def submit_challenge_attempt(
    space_id: str,
    challenge_id: str,
    payload: CreateAttemptRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    space = _get_owned_space(db, space_id, current_user.id)
    challenge = next(
        (ch for ch in (space.challenges or []) if ch.get("id") == challenge_id),
        None,
    )
    if challenge is None:
        raise HTTPException(status_code=404, detail="Challenge not found.")

    cleaned_response = payload.response.strip()
    if not cleaned_response:
        raise HTTPException(status_code=400, detail="Attempt response cannot be empty.")

    lower = cleaned_response.lower()
    keywords = challenge.get("sampleKeywords") or []
    hits = sum(1 for kw in keywords if kw.lower() in lower)
    guided = challenge.get("guidedFeedback") or {}

    if hits >= 2:
        outcome = "demonstrated"
        feedback = guided.get("strong", "Strong reasoning recorded.")
    elif hits == 1:
        outcome = "partial"
        feedback = guided.get("partial", "Good start. Anchor your idea with a concrete example.")
    else:
        outcome = "needs-revision"
        feedback = guided.get("revise", "Try simplifying into one tangible scenario.")

    attempt = ChallengeAttempt(
        user_id=current_user.id,
        space_id=space.id,
        challenge_id=challenge_id,
        response=cleaned_response,
        feedback=feedback,
        hint_used_count=payload.hintUsedCount,
        outcome=outcome,
    )
    db.add(attempt)

    if outcome == "demonstrated":
        skills = list(space.demonstrated_skills or [])
        ch_title = challenge.get("title", challenge_id)
        if ch_title not in skills:
            skills.append(ch_title)
            space.demonstrated_skills = skills

    space.updated_at = datetime.now(timezone.utc)
    _log_activity(
        db,
        current_user.id,
        space.id,
        space.title,
        "Submitted challenge attempt",
        challenge.get("title", challenge_id),
        kind="solve",
    )
    db.commit()
    db.refresh(space)
    return _serialize_space(space)


@router.post(
    "/api/spaces/{space_id}/assessments/{question_id}/answer",
    dependencies=[Depends(require_same_origin)],
)
def record_assessment_answer(
    space_id: str,
    question_id: str,
    payload: RecordAssessmentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    space = _get_owned_space(db, space_id, current_user.id)
    question = next(
        (q for q in (space.assessments or []) if q.get("id") == question_id),
        None,
    )
    if question is None:
        raise HTTPException(status_code=404, detail="Assessment question not found.")

    option_ids = {opt.get("id") for opt in (question.get("options") or [])}
    if payload.optionId not in option_ids:
        raise HTTPException(status_code=400, detail="Invalid option selected.")

    is_correct = question.get("correctOptionId") == payload.optionId

    existing = db.execute(
        select(AssessmentResponse).where(
            AssessmentResponse.user_id == current_user.id,
            AssessmentResponse.space_id == space.id,
            AssessmentResponse.question_id == question_id,
        )
    ).scalar_one_or_none()
    if existing is None:
        db.add(
            AssessmentResponse(
                user_id=current_user.id,
                space_id=space.id,
                question_id=question_id,
                selected_option_id=payload.optionId,
                is_correct=is_correct,
            )
        )
    else:
        existing.selected_option_id = payload.optionId
        existing.is_correct = is_correct

    completed_map = dict(space.completed_assessment_ids or {})
    completed_map[question_id] = payload.optionId
    space.completed_assessment_ids = completed_map
    space.updated_at = datetime.now(timezone.utc)

    _log_activity(
        db,
        current_user.id,
        space.id,
        space.title,
        "Completed assessment check",
        "Recorded response for review in Progress",
        kind="assess",
    )
    db.commit()
    db.refresh(space)
    return _serialize_space(space)


def _find_topic_in_curriculum(
    curriculum_dict: dict[str, Any] | None, topic_id: str
) -> tuple[CurriculumTopic, str, bool]:
    """Return (topic, module_title, is_core) for topic_id inside a CurriculumDocument dict."""
    if not curriculum_dict:
        raise HTTPException(
            status_code=404,
            detail="This Learning Space does not have a structured curriculum yet.",
        )
    doc = CurriculumDocument(**curriculum_dict)
    for mod in doc.modules:
        for t in mod.topics:
            if t.id == topic_id or t.slug == topic_id:
                return t, mod.title, True
    for tr in doc.tracks:
        for mod in tr.modules:
            for t in mod.topics:
                if t.id == topic_id or t.slug == topic_id:
                    return t, f"{tr.title} — {mod.title}", False
    raise HTTPException(status_code=404, detail="Topic not found in curriculum.")


@router.patch(
    "/api/spaces/{space_id}/track",
    dependencies=[Depends(require_same_origin)],
)
def select_application_track(
    space_id: str,
    payload: SelectTrackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    space = _get_owned_space(db, space_id, current_user.id)
    if not space.curriculum:
        raise HTTPException(status_code=400, detail="Space has no structured curriculum.")
    doc = CurriculumDocument(**space.curriculum)
    if payload.trackId is not None:
        valid_ids = {tr.id for tr in doc.tracks}
        if payload.trackId not in valid_ids:
            raise HTTPException(status_code=404, detail="Application track not found.")
        track_title = next(tr.title for tr in doc.tracks if tr.id == payload.trackId)
    else:
        track_title = "Core only"

    space.selected_track_id = payload.trackId
    space.updated_at = datetime.now(timezone.utc)
    _log_activity(
        db,
        current_user.id,
        space.id,
        space.title,
        "Updated application track",
        f"Selected direction: {track_title}",
        kind="explore",
    )
    db.commit()
    db.refresh(space)
    return _serialize_space(space)


@router.post(
    "/api/spaces/{space_id}/curriculum/expand",
    dependencies=[Depends(require_same_origin)],
)
def expand_space_curriculum(
    space_id: str,
    payload: ExpandCurriculumRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Expand an existing curriculum with new modules/topics without overwriting progress."""
    space = _get_owned_space(db, space_id, current_user.id)
    if not space.curriculum or not space.goal_analysis:
        raise HTTPException(
            status_code=400,
            detail="Space does not yet have a structured curriculum to expand.",
        )

    doc = CurriculumDocument(**space.curriculum)
    goal = GoalAnalysis(**space.goal_analysis)
    updated_doc, added = expand_curriculum_safely(doc, goal, payload.instruction, db=db, user=current_user, space_id=space.id)
    updated_path = compute_adaptive_path(updated_doc, existing_path=dict(space.learning_path or {}))
    updated_concepts = project_curriculum_to_concepts(updated_doc, updated_path)

    space.curriculum = updated_doc.model_dump()
    space.learning_path = updated_path
    space.concepts = updated_concepts
    space.curriculum_version = (space.curriculum_version or 1) + 1
    space.updated_at = datetime.now(timezone.utc)

    _log_activity(
        db,
        current_user.id,
        space.id,
        space.title,
        "Expanded curriculum",
        f"Added {added} new topic(s) without altering existing progress.",
        kind="system",
    )
    db.commit()
    db.refresh(space)
    return _serialize_space(space)


@router.patch(
    "/api/spaces/{space_id}/topics/{topic_id}/progress",
    dependencies=[Depends(require_same_origin)],
)
def update_topic_progress(
    space_id: str,
    topic_id: str,
    payload: TopicProgressUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if payload.status not in ALLOWED_ADAPTIVE_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid topic progress status.")

    space = _get_owned_space(db, space_id, current_user.id)
    topic, _mod_title, _is_core = _find_topic_in_curriculum(space.curriculum, topic_id)
    doc = CurriculumDocument(**space.curriculum)  # type: ignore[arg-type]

    path = dict(space.learning_path or {})
    prev_raw = path.get(topic.id) or {"topic_id": topic.id}
    state = TopicProgressState(**prev_raw)
    state.status = payload.status  # type: ignore[assignment]
    if payload.status == "skipped":
        state.skip_reason = (payload.skipReason or "Marked as already familiar by learner").strip()
        state.accelerated = True
        # Never mark a skipped topic as mastered
        state.mastery_score = None
    elif payload.status == "mastered":
        state.skip_reason = None
    if payload.notes is not None:
        state.notes = payload.notes
    state.last_studied_at = datetime.now(timezone.utc).isoformat()
    path[topic.id] = state.model_dump()

    # Recompute readiness for downstream topics while preserving all recorded states
    updated_path = compute_adaptive_path(doc, existing_path=path)
    updated_concepts = project_curriculum_to_concepts(doc, updated_path)

    space.learning_path = updated_path
    space.concepts = updated_concepts
    if payload.status == "mastered":
        skills = list(space.demonstrated_skills or [])
        if topic.title not in skills:
            skills.append(topic.title)
            space.demonstrated_skills = skills
    space.updated_at = datetime.now(timezone.utc)

    _log_activity(
        db,
        current_user.id,
        space.id,
        space.title,
        "Updated topic status",
        f'{topic.short_label} marked as {payload.status.replace("-", " ")}'
        + (f" ({state.skip_reason})" if payload.status == "skipped" and state.skip_reason else ""),
        kind="learn",
    )
    db.commit()
    db.refresh(space)
    return _serialize_space(space)


@router.get("/api/spaces/{space_id}/topics/{topic_id}/lesson")
def get_topic_lesson(
    space_id: str,
    topic_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    space = _get_owned_space(db, space_id, current_user.id)
    topic, _mod_title, _is_core = _find_topic_in_curriculum(space.curriculum, topic_id)
    rec = db.execute(
        select(TopicLessonRecord).where(
            TopicLessonRecord.user_id == current_user.id,
            TopicLessonRecord.space_id == space.id,
            TopicLessonRecord.topic_id == topic.id,
        )
    ).scalar_one_or_none()
    if rec is None:
        return {"exists": False, "lesson": None}
    return {
        "exists": True,
        "lesson": rec.lesson_data,
        "sourceType": rec.source_type,
        "qualityChecks": list(rec.quality_checks or []),
        "updatedAt": _format_relative(rec.updated_at),
    }


@router.post(
    "/api/spaces/{space_id}/topics/{topic_id}/lesson",
    dependencies=[Depends(require_same_origin)],
)
def generate_or_get_topic_lesson(
    space_id: str,
    topic_id: str,
    payload: GenerateLessonRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    space = _get_owned_space(db, space_id, current_user.id)
    topic, mod_title, _is_core = _find_topic_in_curriculum(space.curriculum, topic_id)
    doc = CurriculumDocument(**space.curriculum)  # type: ignore[arg-type]

    existing = db.execute(
        select(TopicLessonRecord).where(
            TopicLessonRecord.user_id == current_user.id,
            TopicLessonRecord.space_id == space.id,
            TopicLessonRecord.topic_id == topic.id,
        )
    ).scalar_one_or_none()

    if existing is not None and not payload.regenerate:
        return {
            "exists": True,
            "lesson": existing.lesson_data,
            "sourceType": existing.source_type,
            "qualityChecks": list(existing.quality_checks or []),
            "updatedAt": _format_relative(existing.updated_at),
        }

    lesson, usage = generate_topic_lesson(
        topic=topic,
        module_title=mod_title,
        subject_domain=doc.subject_domain,
        domain_key=doc.domain_key,
        implementation_language=doc.implementation_language,
        explanation_style=space.explanation_style,
        familiarity=space.familiarity,
        db=db,
        user=current_user,
        space_id=space.id,
    )

    lesson_dict = lesson.model_dump()
    if existing is None:
        rec = TopicLessonRecord(
            user_id=current_user.id,
            space_id=space.id,
            topic_id=topic.id,
            lesson_data=lesson_dict,
            source_type=lesson.source_type,
            quality_checks=lesson.quality_checks,
        )
        db.add(rec)
    else:
        existing.lesson_data = lesson_dict
        existing.source_type = lesson.source_type
        existing.quality_checks = lesson.quality_checks
        existing.updated_at = datetime.now(timezone.utc)
        rec = existing

    # Move topic from ready -> in-progress automatically when learner opens a lesson
    path = dict(space.learning_path or {})
    prev_state = TopicProgressState(**(path.get(topic.id) or {"topic_id": topic.id}))
    if prev_state.status in ("ready", "not-started"):
        prev_state.status = "in-progress"
    prev_state.last_studied_at = datetime.now(timezone.utc).isoformat()
    path[topic.id] = prev_state.model_dump()
    space.learning_path = path
    space.concepts = project_curriculum_to_concepts(doc, path)
    space.updated_at = datetime.now(timezone.utc)

    _log_activity(
        db,
        current_user.id,
        space.id,
        space.title,
        "Generated topic lesson",
        f"Prepared structured lesson for {topic.title}",
        kind="learn",
    )
    db.commit()
    db.refresh(rec)
    return {
        "exists": True,
        "lesson": rec.lesson_data,
        "sourceType": rec.source_type,
        "qualityChecks": list(rec.quality_checks or []),
        "updatedAt": _format_relative(rec.updated_at),
    }


@router.post(
    "/api/spaces/{space_id}/tutor",
    dependencies=[Depends(require_same_origin)],
)
def contextual_space_tutor(
    space_id: str,
    payload: SpaceTutorRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Context-aware AI tutor that knows the space, module, topic, lesson, and learner progress."""
    space = _get_owned_space(db, space_id, current_user.id)

    topic_ctx = "No specific topic selected."
    lesson_excerpt = ""
    if payload.topicId and space.curriculum:
        try:
            topic, mod_title, _is_core = _find_topic_in_curriculum(space.curriculum, payload.topicId)
            st = (space.learning_path or {}).get(topic.id, {})
            topic_ctx = (
                f"Module: {mod_title}\n"
                f"Topic: {topic.title}\n"
                f"Objectives: {'; '.join(topic.learning_objectives)}\n"
                f"Prerequisites: {', '.join(topic.prerequisites) or 'none'}\n"
                f"Current status: {st.get('status', 'not-started')}"
            )
            rec = db.execute(
                select(TopicLessonRecord).where(
                    TopicLessonRecord.user_id == current_user.id,
                    TopicLessonRecord.space_id == space.id,
                    TopicLessonRecord.topic_id == topic.id,
                )
            ).scalar_one_or_none()
            if rec and isinstance(rec.lesson_data, dict):
                intro = str(rec.lesson_data.get("intuitive_intro") or "")[:300]
                if intro:
                    lesson_excerpt = f"\nLesson excerpt: {intro}"
        except HTTPException:
            pass

    impl_lang = (space.goal_analysis or {}).get("implementation_language") if space.goal_analysis else None
    mode_instruction = (
        "Socratic coaching mode: Identify misconceptions, explain WHY reasoning is flawed if applicable, "
        "give ONE helpful hint, and do NOT give away complete solutions when the learner is practicing."
        if payload.mode == "socratic"
        else "Clear explanation mode: Teach with intuition, concrete examples, and an alternate angle if the learner is stuck."
    )
    system_prompt = (
        "You are MOSAIC's contextual AI tutor.\n"
        f"{mode_instruction}\n"
        "Stay concise, direct, honest, and grounded strictly in the learner's active Learning Space context."
    )
    user_prompt = (
        f"Learning Space: {space.title} ({space.subject})\n"
        f"Goal: {space.goal}\n"
        f"Implementation language: {impl_lang or 'not applicable'}\n"
        f"Learner style: {space.explanation_style} | Familiarity: {space.familiarity}\n"
        f"Mastered/demonstrated so far: {', '.join((space.demonstrated_skills or [])[:8]) or 'none yet'}\n"
        f"{topic_ctx}{lesson_excerpt}\n\n"
        f"Learner message: {payload.message.strip()}"
    )

    reply, usage = tracked_text(db, current_user, "socratic_tutor", system_prompt, user_prompt, space_id=space.id, temperature=0.35)

    return {
        "reply": reply,
        "model": ai_config.model,
        "mode": payload.mode,
        "topicId": payload.topicId,
        "usage": {
            "prompt_tokens": usage.get("prompt_tokens") or 0,
            "response_tokens": usage.get("response_tokens") or 0,
            "total_tokens": usage.get("total_tokens") or 0,
        },
    }


@router.get("/api/activity")
def list_activity(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    stmt = (
        select(ActivityEntry)
        .where(ActivityEntry.user_id == current_user.id)
        .order_by(desc(ActivityEntry.created_at))
        .limit(50)
    )
    rows = db.execute(stmt).scalars().all()
    return [
        {
            "id": str(e.id),
            "spaceId": str(e.space_id) if e.space_id else "",
            "spaceTitle": e.space_title,
            "action": e.action,
            "detail": e.detail,
            "timestamp": _format_relative(e.created_at),
            "kind": e.kind,
        }
        for e in rows
    ]
