"""Catalog queries: search, title details and the home feed."""

from dataclasses import dataclass
from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import Select, and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from .db import utcnow
from .models import Availability, Credit, Genre, Provider, Title, TitleGenre, UserPreference, UserSubscription, WatchlistItem
from .serialize import row


@dataclass
class SearchParams:
    q: str | None = None
    providers: list[int] | None = None
    lang: str | None = None
    genre: int | None = None
    year: int | None = None
    type: str | None = None
    mine: bool = False
    sort: str | None = None
    page: int = 1
    limit: int = 20


_with_providers = selectinload(Title.availability).selectinload(Availability.provider)


def to_card(t: Title) -> dict:
    """The small title summary used in rows and search results; one entry per platform, best-known first."""
    seen: dict[int, dict] = {}
    for a in sorted(t.availability, key=lambda a: a.provider.priority):
        if a.provider.id not in seen:
            p = a.provider
            seen[p.id] = {"id": p.id, "name": p.name, "logoUrl": p.logo_url, "offerType": a.offer_type}
    return {
        "id": t.id,
        "name": t.name,
        "type": t.type,
        "language": t.language,
        "year": t.release_date.year if t.release_date else None,
        "backdropUrl": t.backdrop_url,
        "overview": t.overview,
        "rating": t.rating,
        "posterUrl": t.poster_url,
        "providers": list(seen.values()),
    }


def _like(text: str) -> str:
    escaped = text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


async def provider_ids_of(db: AsyncSession, user_id: str | None) -> list[int]:
    if not user_id:
        return []
    return list(await db.scalars(select(UserSubscription.provider_id).where(UserSubscription.user_id == user_id)))


async def list_providers(db: AsyncSession) -> list[dict]:
    return [row(p) for p in await db.scalars(select(Provider).order_by(Provider.priority, Provider.name))]


async def list_genres(db: AsyncSession) -> list[dict]:
    return [row(g) for g in await db.scalars(select(Genre).order_by(Genre.name))]


async def search(db: AsyncSession, p: SearchParams, user_id: str | None = None) -> dict:
    provider_ids = await provider_ids_of(db, user_id) if p.mine else (p.providers or [])
    where = []
    if p.q:
        where.append(Title.name.ilike(_like(p.q), escape="\\"))
    if p.lang:
        where.append(Title.language == p.lang)
    if p.type:
        where.append(Title.type == p.type)
    if p.genre:
        where.append(Title.genres.any(TitleGenre.genre_id == p.genre))
    if p.year:  # a date range, not extract(year), so an index on releaseDate can be used
        where += [Title.release_date >= datetime(p.year, 1, 1), Title.release_date < datetime(p.year + 1, 1, 1)]
    if p.mine or provider_ids:
        where.append(Title.availability.any(Availability.provider_id.in_(provider_ids)))

    if p.sort == "rating":
        first = Title.rating.desc().nulls_last()
    elif p.sort == "newest":
        first = Title.release_date.desc().nulls_last()
    else:
        first = Title.popularity.desc()
    # `id` breaks ties so pages never repeat or skip titles with equal scores.
    query = (
        select(Title)
        .where(*where)
        .order_by(first, Title.id)
        .offset((p.page - 1) * p.limit)
        .limit(p.limit)
        .options(_with_providers)
    )
    rows = (await db.scalars(query)).all()
    total = await db.scalar(select(func.count()).select_from(Title).where(*where))
    return {"data": [to_card(t) for t in rows], "meta": {"page": p.page, "limit": p.limit, "total": total}}


async def title_detail(db: AsyncSession, title_id: int, user_id: str | None = None) -> dict:
    t = await db.scalar(
        select(Title)
        .where(Title.id == title_id)
        .options(
            selectinload(Title.genres).selectinload(TitleGenre.genre),
            selectinload(Title.credits).selectinload(Credit.person),
            _with_providers,
        )
    )
    if not t:
        raise HTTPException(404, "Title not found")
    mine = set(await provider_ids_of(db, user_id))
    status = (
        await db.scalar(select(WatchlistItem.status).where(WatchlistItem.user_id == user_id, WatchlistItem.title_id == title_id))
        if user_id
        else None
    )
    genre_ids = [g.genre_id for g in t.genres]
    similar = (
        await db.scalars(
            select(Title)
            .where(Title.id != title_id, Title.type == t.type, Title.genres.any(TitleGenre.genre_id.in_(genre_ids)))
            .order_by(Title.popularity.desc(), Title.id)
            .limit(12)
            .options(_with_providers)
        )
    ).all()
    # Credits by billing order (no order last), top 15.
    credits = sorted(t.credits, key=lambda c: (c.order is None, c.order or 0))[:15]
    return {
        **row(t),
        "genres": [row(g.genre) for g in t.genres],
        "cast": [{**row(c.person), "role": c.role, "character": c.character} for c in credits],
        "availability": [
            {"offerType": a.offer_type, "provider": row(a.provider), "owned": a.provider_id in mine}
            for a in sorted(t.availability, key=lambda a: a.provider.priority)
        ],
        "inWatchlist": status,
        "similar": [to_card(s) for s in similar],
    }


async def home(db: AsyncSession, user_id: str | None = None) -> dict:
    mine = await provider_ids_of(db, user_id)
    languages = await db.scalar(select(UserPreference.languages).where(UserPreference.user_id == user_id)) if user_id else None
    lang = [Title.language.in_(languages)] if languages else []
    now = utcnow()
    recent = now - timedelta(days=120)

    async def strip(where: list, order) -> list[dict]:
        q: Select = select(Title).where(*where).order_by(order, Title.id).limit(18).options(_with_providers)
        return [to_card(t) for t in (await db.scalars(q)).all()]

    return {
        "trending": await strip(lang, Title.popularity.desc()),
        "newArrivals": await strip(
            [*lang, and_(Title.release_date >= recent, Title.release_date <= now)], Title.release_date.desc()
        ),
        "onMyServices": (
            await strip([*lang, Title.availability.any(Availability.provider_id.in_(mine))], Title.popularity.desc())
            if mine
            else []
        ),
        "topRated": await strip([*lang, Title.rating >= 7.5], Title.popularity.desc()),
    }
