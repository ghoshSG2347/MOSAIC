from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.security import generate_token, hash_token
from app.models.models import (
    EmailVerificationToken,
    PasswordResetToken,
    SessionRecord,
    User,
)
from app.schemas.auth import UserResponse


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def serialize_user(user: User) -> UserResponse:
    profile = user.profile
    return UserResponse(
        id=str(user.id),
        fullName=profile.full_name if profile else "",
        email=user.email,
        username=profile.username if profile else None,
        bio=profile.bio if profile else None,
        interests=list(profile.interests) if profile and profile.interests else [],
        plan=user.plan,
        planModalDismissed=user.plan_modal_dismissed_at is not None,
        emailVerified=user.email_verified,
        createdAt=user.created_at.isoformat(),
    )


def create_session(db: Session, user_id: UUID) -> tuple[str, SessionRecord]:
    raw_token = generate_token(32)
    token_hash = hash_token(raw_token)
    expires_at = utc_now() + timedelta(days=settings.session_ttl_days)
    record = SessionRecord(
        user_id=user_id,
        token_hash=token_hash,
        expires_at=expires_at,
    )
    db.add(record)
    db.flush()
    return raw_token, record


def get_active_session_with_user(db: Session, raw_token: str) -> tuple[SessionRecord, User] | None:
    if not raw_token:
        return None
    token_hash = hash_token(raw_token)
    now = utc_now()
    stmt = (
        select(SessionRecord)
        .options(selectinload(SessionRecord.user).selectinload(User.profile))
        .where(
            SessionRecord.token_hash == token_hash,
            SessionRecord.revoked_at.is_(None),
            SessionRecord.expires_at > now,
        )
    )
    record = db.execute(stmt).scalar_one_or_none()
    if record is None or record.user is None:
        return None
    return record, record.user


def revoke_session(db: Session, raw_token: str) -> bool:
    if not raw_token:
        return False
    token_hash = hash_token(raw_token)
    stmt = (
        update(SessionRecord)
        .where(
            SessionRecord.token_hash == token_hash,
            SessionRecord.revoked_at.is_(None),
        )
        .values(revoked_at=utc_now())
    )
    result = db.execute(stmt)
    return (result.rowcount or 0) > 0


def revoke_all_sessions(db: Session, user_id: UUID) -> int:
    stmt = (
        update(SessionRecord)
        .where(
            SessionRecord.user_id == user_id,
            SessionRecord.revoked_at.is_(None),
        )
        .values(revoked_at=utc_now())
    )
    result = db.execute(stmt)
    return result.rowcount or 0


def create_email_verification_token(db: Session, user_id: UUID) -> str:
    raw_token = generate_token(32)
    record = EmailVerificationToken(
        user_id=user_id,
        token_hash=hash_token(raw_token),
        expires_at=utc_now() + timedelta(hours=24),
    )
    db.add(record)
    db.flush()
    return raw_token


def create_password_reset_token(db: Session, user_id: UUID) -> str:
    raw_token = generate_token(32)
    record = PasswordResetToken(
        user_id=user_id,
        token_hash=hash_token(raw_token),
        expires_at=utc_now() + timedelta(hours=1),
    )
    db.add(record)
    db.flush()
    return raw_token
