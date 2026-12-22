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

    @property
    def daily_limit_free(self) -> int:
        return 25

    @property
    def daily_limit_plus(self) -> int:
        return 150

    @property
    def daily_limit_team(self) -> int:
        return 500


ai_config = AIConfig()
