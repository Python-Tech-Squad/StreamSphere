"""Database engine and sessions (SQLAlchemy 2.0, async, asyncpg driver)."""

from collections.abc import AsyncIterator
from datetime import datetime, timezone
from functools import lru_cache

from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from .config import get_settings


@lru_cache
def get_engine() -> AsyncEngine:
    return create_async_engine(get_settings().async_database_url, pool_size=10, max_overflow=10, pool_pre_ping=True)


@lru_cache
def session_factory() -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(get_engine(), expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    """FastAPI dependency: one session per request."""
    async with session_factory()() as session:
        yield session


def utcnow() -> datetime:
    """Current UTC time without tzinfo, matching the TIMESTAMP(3) columns (stored as UTC)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
