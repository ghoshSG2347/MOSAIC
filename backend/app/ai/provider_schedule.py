"""Google Gemini's documented Pacific-time daily quota reset boundary."""
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

GEMINI_QUOTA_TIMEZONE = "America/Los_Angeles"


def next_gemini_daily_reset(now: datetime | None = None) -> datetime:
    """Return the next midnight Pacific as a UTC-aware instant.

    ZoneInfo applies PST/PDT transitions. The returned timestamp describes only
    Google's documented reset boundary; it does not promise quota availability.
    """
    instant = now or datetime.now(timezone.utc)
    if instant.tzinfo is None:
        raise ValueError("now must be timezone-aware")
    pacific = ZoneInfo(GEMINI_QUOTA_TIMEZONE)
    local_date = instant.astimezone(pacific).date() + timedelta(days=1)
    next_midnight = datetime.combine(local_date, time.min, tzinfo=pacific)
    return next_midnight.astimezone(timezone.utc)
