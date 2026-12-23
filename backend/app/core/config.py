from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
REPO_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(
            str(REPO_ROOT / ".env.local"),
            str(REPO_ROOT / ".env"),
            str(BACKEND_DIR / ".env"),
        ),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = ""
    frontend_origin: str = "http://localhost:5173"
    session_secret: str = "dev-insecure-change-me"
    environment: str = "development"

    session_cookie_name: str = "mosaic_session"
    session_ttl_days: int = 7
    cookie_secure: bool | None = None
    cookie_samesite: str = "lax"

    # Google Gemini AI configuration (backend only; never expose to frontend)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # MOSAIC application limits (not Google's provider quota limits).
    free_daily_token_limit: int = 100_000
    plus_daily_token_limit: int = 500_000
    pro_daily_token_limit: int = 2_000_000
    teams_daily_token_limit: int = 5_000_000
    free_max_input_tokens_per_request: int = 16_000
    free_max_output_tokens_per_request: int = 4_000
    paid_max_input_tokens_per_request: int = 32_000
    paid_max_output_tokens_per_request: int = 8_000
    ai_requests_per_minute: int = 20
    ai_max_concurrent_requests: int = 1
    provider_safety_tokens_24h: int = 500_000
    free_max_learning_spaces: int = 2

    # Optional email provider configuration (not configured by default)
    email_provider: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    email_from: str = ""
    app_base_url: str = "http://localhost:5173"

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() == "production"

    @property
    def effective_cookie_secure(self) -> bool:
        if self.cookie_secure is not None:
            return self.cookie_secure
        return self.is_production

    @property
    def cors_origins(self) -> list[str]:
        origins = [
            o.strip().rstrip("/")
            for o in self.frontend_origin.split(",")
            if o.strip()
        ]
        if not self.is_production:
            for dev_origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
                if dev_origin not in origins:
                    origins.append(dev_origin)
        return origins

    @property
    def email_provider_configured(self) -> bool:
        return bool(
            self.smtp_host.strip()
            and self.email_from.strip()
        )

    @property
    def sqlalchemy_database_url(self) -> str:
        url = self.database_url.strip()
        if not url:
            raise ValueError(
                "DATABASE_URL is not configured. Set it in backend/.env or your environment."
            )
        # Ensure SQLAlchemy uses psycopg3 driver for PostgreSQL URLs.
        if url.startswith("postgres://"):
            url = "postgresql+psycopg://" + url[len("postgres://") :]
        elif url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url[len("postgresql://") :]
        return url


settings = Settings()
