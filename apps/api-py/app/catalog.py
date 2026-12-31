"""Catalog queries: search, title details and the home feed."""

from dataclasses import dataclass
from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import Select, and_, case, func, or_, select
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


# Services that no longer run, in lower case. Their titles stay, but nobody is sent there. ALTT: blocked July 2025.
CLOSED = ("altt", "altbalaji")


# TMDB joins two movie genres into one for series. People pick the single genre; both kinds of titles match.
JOINED_GENRES = {10759: (28, 12), 10765: (878, 14), 10768: (10752,)}


def genres_like(ids: list[int]) -> list[int]:
    """The given genres plus the joined series genres that contain them."""
    return [*ids, *(joined for joined, single in JOINED_GENRES.items() if set(single) & set(ids))]


def offers(t: Title) -> list[Availability]:
    """Where a title can be watched, best-known service first, without services that have closed."""
    open_now = [a for a in t.availability if a.provider.name.strip().lower() not in CLOSED]
    return sorted(open_now, key=lambda a: a.provider.priority)


def to_card(t: Title) -> dict:
    """The small title summary used in rows and search results; one entry per platform, best-known first."""
    seen: dict[int, dict] = {}
    for a in offers(t):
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


def enough_votes():
    """A score counts as "top rated" only when enough people voted. IMDb has far more voters than TMDB; TVmaze gives
    no count, but lists a score only for shows with a following."""
    return or_(
        Title.votes >= case((Title.tmdb_id.is_not(None), 100), else_=1000),
        and_(Title.votes.is_(None), Title.tvmaze_id.is_not(None)),
    )


async def provider_ids_of(db: AsyncSession, user_id: str | None) -> list[int]:
    if not user_id:
        return []
    return list(await db.scalars(select(UserSubscription.provider_id).where(UserSubscription.user_id == user_id)))


async def list_providers(db: AsyncSession) -> list[dict]:
    q = select(Provider).where(func.lower(func.trim(Provider.name)).not_in(CLOSED))
    return [row(p) for p in await db.scalars(q.order_by(Provider.priority, Provider.name))]


async def list_genres(db: AsyncSession) -> list[dict]:
    """All genres, without a joined one (Action & Adventure) whose single genres are all there."""
    genres = [row(g) for g in await db.scalars(select(Genre).order_by(Genre.name))]
    have = {g["id"] for g in genres}
    return [g for g in genres if not (g["id"] in JOINED_GENRES and have.issuperset(JOINED_GENRES[g["id"]]))]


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
        where.append(Title.genres.any(TitleGenre.genre_id.in_(genres_like([p.genre]))))
    if p.year:  # a date range, not extract(year), so an index on releaseDate can be used
        where += [Title.release_date >= datetime(p.year, 1, 1), Title.release_date < datetime(p.year + 1, 1, 1)]
    if p.mine or provider_ids:
        where.append(Title.availability.any(Availability.provider_id.in_(provider_ids)))

    if p.sort == "rating":
        first = case((enough_votes(), Title.rating)).desc().nulls_last()
    elif p.sort == "newest":
        first = Title.release_date.desc().nulls_last()
    else:
        first = Title.popularity.desc()
    # `id` breaks ties so pages never repeat or skip titles with equal scores.
    query = (
        select(Title)
        .where(*where)
        .order_by(first, *([Title.rating.desc().nulls_last()] if p.sort == "rating" else []), Title.id)
        .offset((p.page - 1) * p.limit)
        .limit(p.limit)
        .options(_with_providers)
    )
    rows = (await db.scalars(query)).all()
    total = await db.scalar(select(func.count()).select_from(Title).where(*where))
    return {"data": [to_card(t) for t in rows], "meta": {"page": p.page, "limit": p.limit, "total": total}}


async def suggest(db: AsyncSession, q: str, limit: int = 6) -> list[dict]:
    """Titles for the search box while someone types. Reads our own catalog only, so it is fast and uses no outside quota.
    Fan films and the like (little known, with neither a rating nor a service) appear only in the full search."""
    known = or_(Title.rating.is_not(None), Title.popularity >= 5, Title.availability.any(), func.lower(Title.name) == q.lower())
    starts = Title.name.ilike(_like(q)[1:], escape="\\")
    query = (
        select(Title)
        .where(Title.name.ilike(_like(q), escape="\\"), known)
        .order_by(starts.desc(), Title.popularity.desc(), Title.id)
        .limit(limit)
        .options(_with_providers)
    )
    return [to_card(t) for t in (await db.scalars(query)).all()]


@dataclass
class DiscoverParams:
    genres: list[int]
    providers: list[int]
    exclude: list[int]
    type: str | None = None
    max_runtime: int | None = None
    mine: bool = False
    limit: int = 12


DISCOVER_POOL = 150  # picks are random, but only among the best known matches


async def discover(db: AsyncSession, p: DiscoverParams, user_id: str | None = None) -> list[dict]:
    """Random titles for the "Tonight" page, leaving out what the person already saved or was just shown."""
    provider_ids = await provider_ids_of(db, user_id) if p.mine else p.providers
    where = [Title.poster_url.is_not(None)]
    if p.genres:
        where.append(Title.genres.any(TitleGenre.genre_id.in_(genres_like(p.genres))))
    if p.mine or provider_ids:
        where.append(Title.availability.any(Availability.provider_id.in_(provider_ids)))
    if p.type:
        where.append(Title.type == p.type)
    if p.max_runtime:
        where.append(Title.runtime.between(1, p.max_runtime))
    if p.exclude:
        where.append(Title.id.not_in(p.exclude))
    if user_id:
        where.append(Title.id.not_in(select(WatchlistItem.title_id).where(WatchlistItem.user_id == user_id)))
    pool = select(Title.id).where(*where).order_by(Title.popularity.desc(), Title.id).limit(DISCOVER_POOL).subquery()
    query = select(Title).where(Title.id.in_(select(pool.c.id))).order_by(func.random()).limit(p.limit).options(_with_providers)
    return [{**to_card(t), "runtime": t.runtime} for t in (await db.scalars(query)).all()]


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
            {"offerType": a.offer_type, "provider": row(a.provider), "owned": a.provider_id in mine} for a in offers(t)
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
            [
                *lang,
                Title.release_date.between(recent, now),
                Title.poster_url.is_not(None),
                Title.availability.any(Availability.provider.has(func.lower(func.trim(Provider.name)).not_in(CLOSED))),
            ],
            Title.release_date.desc(),
        ),
        "onMyServices": (
            await strip([*lang, Title.availability.any(Availability.provider_id.in_(mine))], Title.popularity.desc())
            if mine
            else []
        ),
        "topRated": await strip([*lang, Title.rating >= 7.5, enough_votes()], Title.popularity.desc()),
    }
