from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings, overridable via environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    DATABASE_URL: str = "sqlite:///./bookverse.db"
    SECRET_KEY: str = "dev-only-change-this-key-before-production-2026"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    ALGORITHM: str = "HS256"
    BASE_URL: str = "http://localhost:8000"
    # Set to true only when the site is always served over HTTPS.
    COOKIE_SECURE: bool = False

    BACKEND_DIR: Path = Path(__file__).resolve().parent.parent
    UPLOAD_DIR: Path = BACKEND_DIR.parent / "uploads"
    FRONTEND_DIR: Path = BACKEND_DIR.parent / "frontend"

    MAX_IMAGE_SIZE_MB: int = 10
    MAX_BOOK_SIZE_MB: int = 100
    SEED_DEMO: bool = True
    # Strong demo passwords live only in .env, never in source code.
    DEMO_AUTHOR_PASSWORD: str = ""
    DEMO_ADMIN_PASSWORD: str = ""

    # Password recovery (optional). Configure SMTP to let users reset their own
    # password by email. When SMTP_HOST is empty and RESET_LINK_FALLBACK is on,
    # the reset link is returned to the page instead of being emailed, so the
    # recovery flow still works on private/self-hosted installs.
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    SMTP_STARTTLS: bool = True
    SMTP_SSL: bool = False
    RESET_LINK_FALLBACK: bool = True
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30
    SUPPORT_EMAIL: str = "admin@example.com"

    @property
    def upload_root(self) -> Path:
        return Path(self.UPLOAD_DIR).resolve()

    @property
    def frontend_root(self) -> Path:
        return Path(self.FRONTEND_DIR).resolve()


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
