from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, require_same_origin
from app.core.config import settings
from app.core.security import (
    hash_password,
    hash_token,
    login_rate_limiter,
    recovery_rate_limiter,
    register_rate_limiter,
    verify_password,
)
from app.db.session import get_db
from app.models.models import (
    EmailVerificationToken,
    PasswordResetToken,
    Profile,
    User,
    UserPreferences,
)
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
    UserResponse,
    VerifyEmailRequest,
)
from app.services.auth_service import (
    create_email_verification_token,
    create_password_reset_token,
    create_session,
    revoke_all_sessions,
    revoke_session,
    serialize_user,
    utc_now,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _set_session_cookie(response: Response, raw_token: str) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        httponly=True,
        secure=settings.effective_cookie_secure,
        samesite=settings.cookie_samesite,  # type: ignore[arg-type]
        max_age=settings.session_ttl_days * 24 * 60 * 60,
        path="/",
    )


def _clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.session_cookie_name,
        httponly=True,
        secure=settings.effective_cookie_secure,
        samesite=settings.cookie_samesite,  # type: ignore[arg-type]
        path="/",
    )


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> UserResponse:
    register_rate_limiter.check(f"register:{_client_ip(request)}")

    existing = db.execute(
        select(User.id).where(User.email == payload.email)
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        email_verified=False,
        plan="free",
    )
    user.profile = Profile(full_name=payload.full_name, interests=[])
    user.preferences = UserPreferences()
    db.add(user)

    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    create_session_token = None
    try:
        raw_token, _ = create_session(db, user.id)
        create_session_token = raw_token
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not complete registration. Please try again.",
        )

    _set_session_cookie(response, create_session_token)
    return serialize_user(user)


@router.post(
    "/login",
    response_model=UserResponse,
    dependencies=[Depends(require_same_origin)],
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> UserResponse:
    ip = _client_ip(request)
    login_rate_limiter.check(f"login:{ip}")
    login_rate_limiter.check(f"login_email:{payload.email}")

    stmt = (
        select(User)
        .options(selectinload(User.profile))
        .where(User.email == payload.email)
    )
    user = db.execute(stmt).scalar_one_or_none()

    # Generic error message to avoid revealing whether an email exists.
    invalid_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password.",
    )
    if user is None or not verify_password(payload.password, user.password_hash):
        raise invalid_exc

    raw_token, _ = create_session(db, user.id)
    db.commit()

    _set_session_cookie(response, raw_token)
    return serialize_user(user)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_same_origin)],
)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> Response:
    raw_token = request.cookies.get(settings.session_cookie_name)
    if raw_token:
        revoke_session(db, raw_token)
        db.commit()
    _clear_session_cookie(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.post(
    "/logout-all",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_same_origin)],
)
def logout_all(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    revoke_all_sessions(db, current_user.id)
    db.commit()
    _clear_session_cookie(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return serialize_user(current_user)


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    dependencies=[Depends(require_same_origin)],
)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    recovery_rate_limiter.check(f"forgot:{_client_ip(request)}")

    user = db.execute(
        select(User).where(User.email == payload.email)
    ).scalar_one_or_none()
    if user is not None:
        create_password_reset_token(db, user.id)
        db.commit()

    if not settings.email_provider_configured:
        return MessageResponse(
            message=(
                "If an account exists for that email, a password reset token has been generated. "
                "Email delivery is not configured on the server yet."
            ),
            emailDeliveryConfigured=False,
        )

    return MessageResponse(
        message="If an account exists for that email, a password reset link has been sent.",
        emailDeliveryConfigured=True,
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    dependencies=[Depends(require_same_origin)],
)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    recovery_rate_limiter.check(f"reset:{_client_ip(request)}")

    token_hash = hash_token(payload.token)
    now = utc_now()
    record = db.execute(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
    ).scalar_one_or_none()

    if record is None or record.used_at is not None or record.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token is invalid or has expired.",
        )

    user = db.execute(select(User).where(User.id == record.user_id)).scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token is invalid or has expired.",
        )

    user.password_hash = hash_password(payload.new_password)
    record.used_at = now
    revoke_all_sessions(db, user.id)
    db.commit()

    return MessageResponse(message="Your password has been updated. Please sign in again.")


@router.post(
    "/verify-email",
    response_model=MessageResponse,
    dependencies=[Depends(require_same_origin)],
)
def verify_email(
    payload: VerifyEmailRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    recovery_rate_limiter.check(f"verify:{_client_ip(request)}")

    token_hash = hash_token(payload.token)
    now = utc_now()
    record = db.execute(
        select(EmailVerificationToken).where(
            EmailVerificationToken.token_hash == token_hash
        )
    ).scalar_one_or_none()

    if record is None or record.used_at is not None or record.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification token is invalid or has expired.",
        )

    user = db.execute(select(User).where(User.id == record.user_id)).scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification token is invalid or has expired.",
        )

    user.email_verified = True
    record.used_at = now
    db.commit()

    return MessageResponse(message="Your email address has been verified.")


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


@router.post(
    "/change-password",
    response_model=MessageResponse,
    dependencies=[Depends(require_same_origin)],
)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    if len(payload.new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 8 characters long.",
        )
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.password_hash = hash_password(payload.new_password)
    revoke_all_sessions(db, current_user.id)
    new_token, _ = create_session(db, current_user.id)
    db.commit()
    _set_session_cookie(response, new_token)
    return MessageResponse(message="Password updated. Other sessions have been signed out.")


@router.post(
    "/resend-verification",
    response_model=MessageResponse,
    dependencies=[Depends(require_same_origin)],
)
def resend_verification(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    recovery_rate_limiter.check(f"resend:{_client_ip(request)}")

    if current_user.email_verified:
        return MessageResponse(
            message="Your email address is already verified.",
            emailDeliveryConfigured=settings.email_provider_configured,
        )

    create_email_verification_token(db, current_user.id)
    db.commit()

    if not settings.email_provider_configured:
        return MessageResponse(
            message=(
                "A verification token has been generated. "
                "Email delivery is not configured on the server yet."
            ),
            emailDeliveryConfigured=False,
        )

    return MessageResponse(
        message="Verification email sent.",
        emailDeliveryConfigured=True,
    )
