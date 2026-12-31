"""Database tables (SQLAlchemy 2.0 ORM).

Python attributes use snake_case; the database columns keep their original camelCase names
(for example `password_hash` -> "passwordHash"), so the existing database works unchanged.
"""

import secrets
import string
import time
from datetime import datetime
from decimal import Decimal

from sqlalchemy import ARRAY, Boolean, DateTime, Float, ForeignKey, Index, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import ENUM
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from .db import utcnow

Role = ENUM("USER", "ADMIN", name="Role", create_type=False)
TitleType = ENUM("MOVIE", "SERIES", name="TitleType", create_type=False)
OfferType = ENUM("FLATRATE", "RENT", "BUY", "FREE", "ADS", name="OfferType", create_type=False)
WatchStatus = ENUM("WANT", "WATCHING", "WATCHED", name="WatchStatus", create_type=False)

WATCH_STATUSES = ("WANT", "WATCHING", "WATCHED")
TS = DateTime(timezone=False)  # TIMESTAMP(3), values are UTC

_B36 = string.digits + string.ascii_lowercase


def new_id() -> str:
    """Collision-resistant, roughly time-ordered id in the same style as the existing cuid ids ("c" + 24 chars)."""
    n = int(time.time() * 1000)
    stamp = ""
    while n:
        n, r = divmod(n, 36)
        stamp = _B36[r] + stamp
    return "c" + stamp + "".join(secrets.choice(_B36) for _ in range(24 - len(stamp)))


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "User"
    id: Mapped[str] = mapped_column(Text, primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(Text, unique=True)
    password_hash: Mapped[str | None] = mapped_column("passwordHash", Text)
    google_uid: Mapped[str | None] = mapped_column("googleUid", Text, unique=True)
    avatar_url: Mapped[str | None] = mapped_column("avatarUrl", Text)
    name: Mapped[str | None] = mapped_column(Text)
    role: Mapped[str] = mapped_column(Role, default="USER", server_default="USER")
    created_at: Mapped[datetime] = mapped_column("createdAt", TS, default=utcnow)
    # Login tokens issued before this moment are refused (set when a Google account takes over the email).
    tokens_valid_after: Mapped[datetime | None] = mapped_column("tokensValidAfter", TS)

    preference: Mapped["UserPreference | None"] = relationship(back_populates="user", lazy="raise", cascade="all")
    subscriptions: Mapped[list["UserSubscription"]] = relationship(lazy="raise", cascade="all")


class UserPreference(Base):
    __tablename__ = "UserPreference"
    user_id: Mapped[str] = mapped_column("userId", ForeignKey("User.id", ondelete="CASCADE"), primary_key=True)
    languages: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)
    genre_ids: Mapped[list[int]] = mapped_column("genreIds", ARRAY(Integer), default=list)
    user: Mapped[User] = relationship(back_populates="preference", lazy="raise")


class Provider(Base):
    __tablename__ = "Provider"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tmdb_id: Mapped[int | None] = mapped_column("tmdbId", Integer, unique=True)
    tvmaze_id: Mapped[int | None] = mapped_column("tvmazeId", Integer, unique=True)
    name: Mapped[str] = mapped_column(Text)
    logo_url: Mapped[str | None] = mapped_column("logoUrl", Text)
    priority: Mapped[int] = mapped_column(Integer, default=999)


class UserSubscription(Base):
    __tablename__ = "UserSubscription"
    user_id: Mapped[str] = mapped_column("userId", ForeignKey("User.id", ondelete="CASCADE"), primary_key=True)
    provider_id: Mapped[int] = mapped_column("providerId", ForeignKey("Provider.id"), primary_key=True)
    monthly_cost: Mapped[Decimal | None] = mapped_column("monthlyCost", Numeric(65, 30))
    provider: Mapped[Provider] = relationship(lazy="raise")


class Title(Base):
    __tablename__ = "Title"
    __table_args__ = (
        UniqueConstraint("tmdbId", "type", name="Title_tmdbId_type_key"),
        Index("Title_popularity_idx", "popularity"),
        Index("Title_language_idx", "language"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tmdb_id: Mapped[int | None] = mapped_column("tmdbId", Integer)
    tvmaze_id: Mapped[int | None] = mapped_column("tvmazeId", Integer, unique=True)
    imdb_id: Mapped[str | None] = mapped_column("imdbId", Text, unique=True)  # e.g. "tt15327088", from OMDb
    type: Mapped[str] = mapped_column(TitleType)
    name: Mapped[str] = mapped_column(Text)
    overview: Mapped[str | None] = mapped_column(Text)
    language: Mapped[str] = mapped_column(Text)
    release_date: Mapped[datetime | None] = mapped_column("releaseDate", TS)
    runtime: Mapped[int | None] = mapped_column(Integer)
    rating: Mapped[float | None] = mapped_column(Float)
    votes: Mapped[int | None] = mapped_column(Integer)  # how many people rated it; TVmaze does not say
    popularity: Mapped[float] = mapped_column(Float, default=0)
    poster_url: Mapped[str | None] = mapped_column("posterUrl", Text)
    backdrop_url: Mapped[str | None] = mapped_column("backdropUrl", Text)
    trailer_url: Mapped[str | None] = mapped_column("trailerUrl", Text)
    watch_link: Mapped[str | None] = mapped_column("watchLink", Text)
    details_synced: Mapped[bool] = mapped_column("detailsSynced", Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column("createdAt", TS, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column("updatedAt", TS, default=utcnow, onupdate=utcnow)

    genres: Mapped[list["TitleGenre"]] = relationship(lazy="raise", cascade="all, delete-orphan")
    credits: Mapped[list["Credit"]] = relationship(lazy="raise", cascade="all, delete-orphan")
    availability: Mapped[list["Availability"]] = relationship(lazy="raise", cascade="all, delete-orphan")


class Genre(Base):
    __tablename__ = "Genre"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    name: Mapped[str] = mapped_column(Text)


class TitleGenre(Base):
    __tablename__ = "TitleGenre"
    title_id: Mapped[int] = mapped_column("titleId", ForeignKey("Title.id", ondelete="CASCADE"), primary_key=True)
    genre_id: Mapped[int] = mapped_column("genreId", ForeignKey("Genre.id"), primary_key=True)
    genre: Mapped[Genre] = relationship(lazy="raise")


class Person(Base):
    __tablename__ = "Person"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tmdb_id: Mapped[int | None] = mapped_column("tmdbId", Integer, unique=True)
    tvmaze_id: Mapped[int | None] = mapped_column("tvmazeId", Integer, unique=True)
    name: Mapped[str] = mapped_column(Text)
    profile_url: Mapped[str | None] = mapped_column("profileUrl", Text)


class Credit(Base):
    __tablename__ = "Credit"
    title_id: Mapped[int] = mapped_column("titleId", ForeignKey("Title.id", ondelete="CASCADE"), primary_key=True)
    person_id: Mapped[int] = mapped_column("personId", ForeignKey("Person.id"), primary_key=True)
    role: Mapped[str] = mapped_column(Text, primary_key=True)
    character: Mapped[str | None] = mapped_column(Text)
    order: Mapped[int | None] = mapped_column(Integer)
    person: Mapped[Person] = relationship(lazy="raise")


class Availability(Base):
    __tablename__ = "Availability"
    __table_args__ = (
        UniqueConstraint(
            "titleId", "providerId", "region", "offerType", name="Availability_titleId_providerId_region_offerType_key"
        ),
        Index("Availability_providerId_region_idx", "providerId", "region"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title_id: Mapped[int] = mapped_column("titleId", ForeignKey("Title.id", ondelete="CASCADE"))
    provider_id: Mapped[int] = mapped_column("providerId", ForeignKey("Provider.id"))
    region: Mapped[str] = mapped_column(String, default="IN")
    offer_type: Mapped[str] = mapped_column("offerType", OfferType)
    first_seen: Mapped[datetime] = mapped_column("firstSeen", TS, default=utcnow)
    last_seen: Mapped[datetime] = mapped_column("lastSeen", TS, default=utcnow)
    provider: Mapped[Provider] = relationship(lazy="raise")


class WatchlistItem(Base):
    __tablename__ = "WatchlistItem"
    __table_args__ = (Index("WatchlistItem_userId_watchedAt_idx", "userId", "watchedAt"),)
    user_id: Mapped[str] = mapped_column("userId", ForeignKey("User.id", ondelete="CASCADE"), primary_key=True)
    title_id: Mapped[int] = mapped_column("titleId", ForeignKey("Title.id", ondelete="CASCADE"), primary_key=True)
    status: Mapped[str] = mapped_column(WatchStatus, default="WANT")
    added_at: Mapped[datetime] = mapped_column("addedAt", TS, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column("updatedAt", TS, default=utcnow, onupdate=utcnow)
    # When the user marked it watched; drives the watch history.
    watched_at: Mapped[datetime | None] = mapped_column("watchedAt", TS)
    title: Mapped[Title] = relationship(lazy="raise")


class Review(Base):
    __tablename__ = "Review"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column("userId", ForeignKey("User.id", ondelete="CASCADE"), unique=True)
    rating: Mapped[int] = mapped_column(Integer)  # 1 to 5
    text: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column("createdAt", TS, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column("updatedAt", TS, default=utcnow, onupdate=utcnow)


class SyncLog(Base):
    __tablename__ = "SyncLog"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(Text)
    items: Mapped[int] = mapped_column(Integer, default=0)
    error: Mapped[str | None] = mapped_column(Text)
    started_at: Mapped[datetime] = mapped_column("startedAt", TS, default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column("finishedAt", TS)
