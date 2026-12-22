from urllib.parse import urlparse

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.models.models import User
from app.services.auth_service import get_active_session_with_user


def _extract_origin(url: str) -> str:
    parsed = urlparse(url)
    if not parsed.scheme or not parsed.netloc:
        return ""
    return f"{parsed.scheme}://{parsed.netloc}".rstrip("/")


def require_same_origin(request: Request) -> None:
    """CSRF protection for cookie-authenticated state-changing requests.

    Validates the Origin header (or Referer fallback) against configured CORS origins.
    Non-browser clients (e.g. curl/tests) that omit both headers are allowed when no
    cross-site origin is present.
    """
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    origin = request.headers.get("origin")
    referer = request.headers.get("referer")
    candidate = ""
    if origin:
        candidate = origin.strip().rstrip("/")
    elif referer:
        candidate = _extract_origin(referer.strip())

    if candidate and candidate not in settings.cors_origins:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cross-origin request rejected.",
        )


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    raw_token = request.cookies.get(settings.session_cookie_name)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    result = get_active_session_with_user(db, raw_token)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session is invalid or has expired.",
        )
    _, user = result
    return user
