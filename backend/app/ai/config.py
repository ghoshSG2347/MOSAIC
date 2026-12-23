from app.core.config import settings

# Default stable Gemini Flash model; override via GEMINI_MODEL env var.
DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"


class AIConfig:
    @property
    def api_key(self) -> str:
        return settings.gemini_api_key.strip()

    @property
    def model(self) -> str:
        return settings.gemini_model.strip() or DEFAULT_GEMINI_MODEL

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    @property
    def request_timeout_seconds(self) -> float:
        return 12.0

    @property
    def total_timeout_seconds(self) -> float:
        return 26.0

    def daily_token_limit(self, plan: str) -> int:
        return {
            "free": settings.free_daily_token_limit,
            "plus": settings.plus_daily_token_limit,
            "pro": settings.pro_daily_token_limit,
            "team": settings.teams_daily_token_limit,
        }.get(plan.lower(), settings.free_daily_token_limit)

    def input_token_limit(self, plan: str) -> int:
        return settings.free_max_input_tokens_per_request if plan.lower() == "free" else settings.paid_max_input_tokens_per_request

    def output_token_limit(self, plan: str) -> int:
        return settings.free_max_output_tokens_per_request if plan.lower() == "free" else settings.paid_max_output_tokens_per_request


ai_config = AIConfig()
