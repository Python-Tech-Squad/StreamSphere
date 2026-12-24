"""App settings, read from environment variables or the .env file (see .env.example)."""

from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    jwt_secret: str
    tmdb_api_key: str = ""
    tmdb_region: str = "IN"
    # api.tmdb.org is TMDB's official alternate domain; api.themoviedb.org is blocked by some Indian ISPs.
    tmdb_base_url: str = "https://api.tmdb.org/3"
    port: int = 4000
    web_origin: str = "http://localhost:3000"
    catalog_sources: str = "tmdb,tvmaze"
    tvmaze_limit: int = 300
    sync_pages: int = 5
    firebase_project_id: str = ""
    # OMDb (IMDb data): searched live for movies and series when a key is set. The free key allows 1,000 calls a day.
    omdb_api_key: str = ""
    omdb_daily_limit: int = 900
    app_env: str = "development"
    scheduler_enabled: bool = True

    @field_validator("jwt_secret")
    @classmethod
    def long_secret(cls, v: str) -> str:
        if len(v) < 32:
            raise ValueError("JWT_SECRET must be set (32+ chars)")
        return v

    @property
    def async_database_url(self) -> str:
        """Turns a plain postgresql:// URL (as used by Prisma and psql) into one for SQLAlchemy + asyncpg."""
        url = self.database_url.split("?", 1)[0]  # drop ?schema=public, which asyncpg does not accept
        for prefix in ("postgresql://", "postgres://"):
            if url.startswith(prefix):
                return "postgresql+asyncpg://" + url[len(prefix) :]
        return url

    @property
    def db_connect_args(self) -> dict:
        """asyncpg does not read ?sslmode= from the URL, so hosted databases such as Neon get SSL from here."""
        query = self.database_url.split("?", 1)[1] if "?" in self.database_url else ""
        mode = next((p.split("=", 1)[1] for p in query.split("&") if p.startswith("sslmode=")), "")
        return {"ssl": "require"} if mode in ("require", "verify-ca", "verify-full") else {}

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
