from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_same_origin
from app.core.config import settings
from app.db.session import get_db
from app.models.models import (
    ActivityEntry,
    AssessmentResponse,
    ChallengeAttempt,
    LearningSpace,
    Profile,
    User,
    UserPreferences,
)
from app.schemas.auth import UserResponse
from app.services.auth_service import serialize_user

router = APIRouter(tags=["profile-and-preferences"])

DEFAULT_NOTIFICATIONS: dict[str, bool] = {
    "learningReminders": True,
    "progressUpdates": True,
    "productAnnouncements": False,
    "securityAlerts": True,
}

ALLOWED_THEMES = {"light", "dark", "system"}
ALLOWED_DENSITIES = {"comfortable", "compact"}
ALLOWED_STYLES = {"intuition-first", "structured", "example-led", "concise"}
ALLOWED_DIFFICULTIES = {"foundational", "balanced", "challenging"}
ALLOWED_CADENCES = {"daily", "weekdays", "weekly", "off"}


class ProfilePatchRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    username: str | None = Field(default=None, max_length=64)
    bio: str | None = Field(default=None, max_length=1000)
    interests: list[str] | None = Field(default=None, max_length=20)


class NotificationsPayload(BaseModel):
    learningReminders: bool = True
    progressUpdates: bool = True
    productAnnouncements: bool = False
    securityAlerts: bool = True


class PreferencesResponse(BaseModel):
    language: str
    explanationStyle: str
    preferredDifficulty: str
    theme: str
    density: str
    notifications: NotificationsPayload
    reminderCadence: str


class PreferencesPatchRequest(BaseModel):
    language: str | None = Field(default=None, max_length=32)
    explanationStyle: str | None = Field(default=None, max_length=32)
    preferredDifficulty: str | None = Field(default=None, max_length=32)
    theme: str | None = Field(default=None, max_length=16)
    density: str | None = Field(default=None, max_length=16)
    notifications: dict[str, bool] | None = None
    reminderCadence: str | None = Field(default=None, max_length=32)


def _get_or_create_preferences(db: Session, user: User) -> UserPreferences:
    prefs = db.execute(
        select(UserPreferences).where(UserPreferences.user_id == user.id)
    ).scalar_one_or_none()
    if prefs is None:
        prefs = UserPreferences(user_id=user.id)
        db.add(prefs)
        db.flush()
    return prefs


def _serialize_preferences(prefs: UserPreferences) -> PreferencesResponse:
    merged = {**DEFAULT_NOTIFICATIONS, **(prefs.notifications or {})}
    return PreferencesResponse(
        language=prefs.language,
        explanationStyle=prefs.explanation_style,
        preferredDifficulty=prefs.preferred_difficulty,
        theme=prefs.theme,
        density=prefs.density,
        notifications=NotificationsPayload(**merged),
        reminderCadence=prefs.reminder_cadence,
    )


@router.get("/api/profile", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)) -> UserResponse:
    return serialize_user(current_user)


@router.patch(
    "/api/profile",
    response_model=UserResponse,
    dependencies=[Depends(require_same_origin)],
)
def update_profile(
    payload: ProfilePatchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    profile = db.execute(
        select(Profile).where(Profile.user_id == current_user.id)
    ).scalar_one_or_none()
    if profile is None:
        profile = Profile(user_id=current_user.id, full_name="", interests=[])
        db.add(profile)

    if payload.full_name is not None:
        cleaned = payload.full_name.strip()
        if len(cleaned) < 2:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Full name must be at least 2 characters.",
            )
        profile.full_name = cleaned

    if payload.username is not None:
        cleaned_username = payload.username.strip() or None
        if cleaned_username is not None:
            existing = db.execute(
                select(Profile.user_id).where(
                    Profile.username == cleaned_username,
                    Profile.user_id != current_user.id,
                )
            ).scalar_one_or_none()
            if existing is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="That username is already taken.",
                )
        profile.username = cleaned_username

    if payload.bio is not None:
        profile.bio = payload.bio.strip() or None

    if payload.interests is not None:
        profile.interests = [
            item.strip()[:60] for item in payload.interests if item and item.strip()
        ][:20]

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That username is already taken.",
        )

    db.refresh(current_user)
    return serialize_user(current_user)


@router.get("/api/preferences", response_model=PreferencesResponse)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PreferencesResponse:
    prefs = _get_or_create_preferences(db, current_user)
    db.commit()
    return _serialize_preferences(prefs)


@router.patch(
    "/api/preferences",
    response_model=PreferencesResponse,
    dependencies=[Depends(require_same_origin)],
)
def update_preferences(
    payload: PreferencesPatchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PreferencesResponse:
    prefs = _get_or_create_preferences(db, current_user)

    if payload.language is not None:
        prefs.language = payload.language.strip()[:32] or "English"

    if payload.explanationStyle is not None:
        if payload.explanationStyle not in ALLOWED_STYLES:
            raise HTTPException(status_code=400, detail="Invalid explanation style.")
        prefs.explanation_style = payload.explanationStyle

    if payload.preferredDifficulty is not None:
        if payload.preferredDifficulty not in ALLOWED_DIFFICULTIES:
            raise HTTPException(status_code=400, detail="Invalid difficulty preference.")
        prefs.preferred_difficulty = payload.preferredDifficulty

    if payload.theme is not None:
        if payload.theme not in ALLOWED_THEMES:
            raise HTTPException(status_code=400, detail="Invalid theme mode.")
        prefs.theme = payload.theme

    if payload.density is not None:
        if payload.density not in ALLOWED_DENSITIES:
            raise HTTPException(status_code=400, detail="Invalid layout density.")
        prefs.density = payload.density

    if payload.reminderCadence is not None:
        if payload.reminderCadence not in ALLOWED_CADENCES:
            raise HTTPException(status_code=400, detail="Invalid reminder cadence.")
        prefs.reminder_cadence = payload.reminderCadence

    if payload.notifications is not None:
        merged = {**DEFAULT_NOTIFICATIONS, **(prefs.notifications or {})}
        for key in DEFAULT_NOTIFICATIONS:
            if key in payload.notifications:
                merged[key] = bool(payload.notifications[key])
        prefs.notifications = merged

    db.commit()
    db.refresh(prefs)
    return _serialize_preferences(prefs)


@router.get("/api/account/export")
def export_account_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Export only the authenticated user's own persisted records."""
    prefs = _get_or_create_preferences(db, current_user)
    spaces = db.execute(
        select(LearningSpace).where(LearningSpace.user_id == current_user.id)
    ).scalars().all()
    attempts = db.execute(
        select(ChallengeAttempt).where(ChallengeAttempt.user_id == current_user.id)
    ).scalars().all()
    assessments = db.execute(
        select(AssessmentResponse).where(AssessmentResponse.user_id == current_user.id)
    ).scalars().all()
    activities = db.execute(
        select(ActivityEntry).where(ActivityEntry.user_id == current_user.id)
    ).scalars().all()

    return {
        "user": serialize_user(current_user).model_dump(),
        "preferences": _serialize_preferences(prefs).model_dump(),
        "learningSpaces": [
            {
                "id": str(s.id),
                "title": s.title,
                "subject": s.subject,
                "goal": s.goal,
                "familiarity": s.familiarity,
                "explanationStyle": s.explanation_style,
                "experimentKind": s.experiment_kind,
                "status": s.status,
                "concepts": s.concepts,
                "demonstratedSkills": s.demonstrated_skills,
                "uncertainAreas": s.uncertain_areas,
                "completedAssessmentIds": s.completed_assessment_ids,
                "createdAt": s.created_at.isoformat(),
                "updatedAt": s.updated_at.isoformat(),
            }
            for s in spaces
        ],
        "challengeAttempts": [
            {
                "id": str(a.id),
                "spaceId": str(a.space_id),
                "challengeId": a.challenge_id,
                "response": a.response,
                "feedback": a.feedback,
                "hintUsedCount": a.hint_used_count,
                "outcome": a.outcome,
                "createdAt": a.created_at.isoformat(),
            }
            for a in attempts
        ],
        "assessmentResponses": [
            {
                "id": str(r.id),
                "spaceId": str(r.space_id),
                "questionId": r.question_id,
                "selectedOptionId": r.selected_option_id,
                "isCorrect": r.is_correct,
                "createdAt": r.created_at.isoformat(),
            }
            for r in assessments
        ],
        "activity": [
            {
                "id": str(e.id),
                "spaceId": str(e.space_id) if e.space_id else None,
                "spaceTitle": e.space_title,
                "action": e.action,
                "detail": e.detail,
                "kind": e.kind,
                "createdAt": e.created_at.isoformat(),
            }
            for e in activities
        ],
    }


@router.delete(
    "/api/account",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_same_origin)],
)
def delete_account(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Permanently delete the authenticated user and cascade-delete all owned data."""
    db.delete(current_user)
    db.commit()
    response.delete_cookie(
        key=settings.session_cookie_name,
        httponly=True,
        secure=settings.effective_cookie_secure,
        samesite=settings.cookie_samesite,  # type: ignore[arg-type]
        path="/",
    )
    response.status_code = status.HTTP_204_NO_CONTENT
    return response
