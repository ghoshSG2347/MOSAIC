import json
import logging
import re
import time
from typing import Any

from fastapi import HTTPException, status

from app.ai.config import ai_config

logger = logging.getLogger("mosaic.ai")

MAX_TRANSIENT_RETRIES = 1
DEFAULT_RETRY_DELAY_SECONDS = 0.8
MAX_RETRY_DELAY_SECONDS = 3.0
MIN_RETRY_BUDGET_SECONDS = 2.0


class ProviderResponseFormatError(HTTPException):
    def __init__(self, detail: str, usage: dict[str, int | None]) -> None:
        super().__init__(status_code=status.HTTP_502_BAD_GATEWAY, detail=detail)
        self.usage = usage


def _get_genai_client(timeout_seconds: float | None = None) -> Any:
    if not ai_config.is_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini AI is not configured on the server. Set GEMINI_API_KEY in backend/.env.",
        )
    try:
        from google import genai  # type: ignore[import-not-found]
    except ImportError:
        logger.error("google-genai SDK is not installed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The Gemini AI SDK is not installed on the server.",
        )
    effective_timeout = timeout_seconds if timeout_seconds is not None else ai_config.request_timeout_seconds
    return genai.Client(
        api_key=ai_config.api_key,
        http_options={
            "timeout": max(1000, int(effective_timeout * 1000)),
            # Disable SDK-level silent retries (default is 5 attempts including 429/500/503)
            # so MOSAIC strictly enforces at most one retry for transient 500/503 errors.
            "retry_options": {"attempts": 1},
        },
    )


def _get_status_code(exc: Exception) -> int | None:
    code = getattr(exc, "code", None)
    if code is None:
        code = getattr(exc, "status_code", None)
    if isinstance(code, int):
        return code
    return None


def _is_transient_server_error(exc: Exception) -> bool:
    """Return True only for transient 500/503 server errors eligible for one retry.

    Explicitly excludes 400 (malformed), 401/403 (auth/invalid key), 404 (unavailable model),
    and 429 (quota/rate limit).
    """
    status_code = _get_status_code(exc)
    if status_code is not None:
        return status_code in (500, 503)

    err_name = type(exc).__name__.lower()
    err_msg = str(exc).lower()
    if any(tok in err_msg for tok in ("400", "401", "403", "404", "429", "api key", "quota", "invalid_argument")):
        return False
    if "servererror" in err_name:
        if any(tok in err_msg for tok in ("500", "503", "internal", "unavailable", "overloaded")):
            return True
    return False


def _extract_retry_delay_seconds(exc: Exception) -> float:
    """Respect provider retry guidance where available, bounded to a short delay."""
    response = getattr(exc, "response", None)
    headers = getattr(response, "headers", None) if response is not None else None
    if headers is not None:
        retry_after = headers.get("retry-after") or headers.get("Retry-After")
        if retry_after is not None:
            try:
                suggested = float(str(retry_after).strip())
                return max(0.2, min(suggested, MAX_RETRY_DELAY_SECONDS))
            except ValueError:
                pass

    msg = str(exc)
    # Match e.g. "retryDelay": "2s" or "retry in 1.5s"
    match = re.search(r"retry(?:delay| in)[\"':\s]+([0-9]+(?:\.[0-9]+)?)s", msg, re.IGNORECASE)
    if match:
        try:
            suggested = float(match.group(1))
            return max(0.2, min(suggested, MAX_RETRY_DELAY_SECONDS))
        except ValueError:
            pass
    return DEFAULT_RETRY_DELAY_SECONDS


def _map_exception_to_http(exc: Exception) -> HTTPException:
    status_code = _get_status_code(exc)
    err_msg = str(exc).lower()

    if status_code == 429 or "quota" in err_msg or "429" in err_msg or "resource_exhausted" in err_msg:
        return HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="AI usage quota or rate limit has been reached. Please try again later.",
        )
    if status_code == 503 or "unavailable" in err_msg or "overloaded" in err_msg:
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The AI provider is temporarily unavailable. Please try again shortly.",
        )
    if (
        status_code in (401, 403)
        or "api key" in err_msg
        or "401" in err_msg
        or "unauthenticated" in err_msg
        or "permission_denied" in err_msg
    ):
        return HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI service authentication failed. Please contact the administrator.",
        )
    if status_code == 504 or "timeout" in err_msg or "deadline" in err_msg:
        return HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="The AI service took too long to respond. Please try again.",
        )
    if status_code == 404 or "not found" in err_msg or "404" in err_msg:
        return HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The configured AI model is currently unavailable.",
        )
    if status_code == 400 or "400" in err_msg or "invalid_argument" in err_msg:
        return HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The AI request could not be processed due to invalid input.",
        )
    return HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail="Unable to generate an AI response right now. Please try again.",
    )


def _extract_usage(usage_meta: Any) -> dict[str, int | None]:
    def _opt_int(attr: str) -> int | None:
        val = getattr(usage_meta, attr, None)
        return int(val) if isinstance(val, (int, float)) else None

    if usage_meta is None:
        return {"prompt_tokens": None, "response_tokens": None, "total_tokens": None}
    return {
        "prompt_tokens": _opt_int("prompt_token_count"),
        "response_tokens": _opt_int("candidates_token_count"),
        "total_tokens": _opt_int("total_token_count"),
        "cached_content_tokens": _opt_int("cached_content_token_count"),
        "thinking_tokens": _opt_int("thoughts_token_count"),
    }


def generate_text(
    system_instruction: str,
    user_prompt: str,
    *,
    temperature: float = 0.4,
    request_timeout_seconds: float | None = None,
    total_timeout_seconds: float | None = None,
    response_mime_type: str | None = None,
    max_output_tokens: int | None = None,
) -> tuple[str, dict[str, int | None]]:
    """Call Google Gemini and return (text, usage_dict).

    Performs at most one bounded retry on transient 500/503 server errors within the
    total timeout budget. SDK-level silent retries are disabled so total attempts <= 2.
    Never retries invalid keys, unavailable models, quota errors, or malformed requests.
    Never fabricates a response on failure.
    """
    effective_total = total_timeout_seconds if total_timeout_seconds is not None else ai_config.total_timeout_seconds
    effective_req = request_timeout_seconds if request_timeout_seconds is not None else ai_config.request_timeout_seconds
    deadline = time.monotonic() + effective_total
    last_exc: Exception | None = None
    response: Any = None

    gen_config: dict[str, Any] = {
        "system_instruction": system_instruction,
        "temperature": temperature,
    }
    if response_mime_type:
        gen_config["response_mime_type"] = response_mime_type
    if max_output_tokens:
        gen_config["max_output_tokens"] = max_output_tokens

    for attempt in range(MAX_TRANSIENT_RETRIES + 1):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            logger.error("Gemini request exceeded total timeout budget")
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="The AI service took too long to respond. Please try again.",
            )
        attempt_timeout = min(effective_req, remaining)
        client = _get_genai_client(timeout_seconds=attempt_timeout)
        try:
            response = client.models.generate_content(
                model=ai_config.model,
                contents=user_prompt,
                config=gen_config,
            )
            last_exc = None
            break
        except Exception as exc:
            last_exc = exc
            err_name = type(exc).__name__
            if attempt < MAX_TRANSIENT_RETRIES and _is_transient_server_error(exc):
                delay = _extract_retry_delay_seconds(exc)
                remaining_after_sleep = deadline - time.monotonic() - delay
                if remaining_after_sleep >= MIN_RETRY_BUDGET_SECONDS:
                    logger.warning(
                        "Transient Gemini error (%s); retrying once in %.2fs",
                        err_name,
                        delay,
                    )
                    time.sleep(delay)
                    continue
                logger.warning(
                    "Transient Gemini error (%s); skipping retry due to insufficient timeout budget",
                    err_name,
                )
            logger.error("Gemini API call failed: %s (code=%s)", err_name, _get_status_code(exc))
            raise _map_exception_to_http(exc)

    if last_exc is not None:
        raise _map_exception_to_http(last_exc)

    text = getattr(response, "text", None)
    if not text or not isinstance(text, str) or not text.strip():
        logger.error("Gemini returned an empty or malformed response")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI service returned an empty response. Please try again.",
        )

    usage = _extract_usage(getattr(response, "usage_metadata", None))
    return text.strip(), usage


def _strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def generate_json(
    system_instruction: str,
    user_prompt: str,
    *,
    temperature: float = 0.25,
    request_timeout_seconds: float = 28.0,
    total_timeout_seconds: float = 48.0,
    max_output_tokens: int = 8192,
) -> tuple[dict[str, Any], dict[str, int | None]]:
    """Call Google Gemini requesting structured JSON output and parse strictly."""
    raw, usage = generate_text(
        system_instruction,
        user_prompt,
        temperature=temperature,
        request_timeout_seconds=request_timeout_seconds,
        total_timeout_seconds=total_timeout_seconds,
        response_mime_type="application/json",
        max_output_tokens=max_output_tokens,
    )
    cleaned = _strip_json_fences(raw)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        logger.error("Gemini returned invalid JSON: %s", exc)
        raise ProviderResponseFormatError("The AI service returned malformed structured data. Please try again.", usage)
    if not isinstance(parsed, dict):
        raise ProviderResponseFormatError("The AI service returned an unexpected data format. Please try again.", usage)
    return parsed, usage
