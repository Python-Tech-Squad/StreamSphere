"""Public catalog routes; personalised when a valid token is sent."""

import asyncio
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from .. import catalog
from ..db import get_session
from ..security import JwtUser, optional_user
from ..sync.service import sync_service

router = APIRouter(tags=["catalog"])

# How long a search waits for the live import before answering with what is already in the catalog.
LIVE_IMPORT_WAIT_S = 4.5
INT32_MAX = 2_147_483_647
_background: set[asyncio.Task] = set()  # keeps background imports alive until they finish


def _int_list(raw: str | None) -> list[int]:
    if not raw:
        return []
    out = []
    for part in raw.split(","):
        part = part.strip()
        if part.isdigit() and 1 <= int(part) <= INT32_MAX:  # anything else is ignored, as before
            out.append(int(part))
    return out


@router.get("/providers")
async def providers(db: AsyncSession = Depends(get_session)):
    return await catalog.list_providers(db)


@router.get("/genres")
async def genres(db: AsyncSession = Depends(get_session)):
    return await catalog.list_genres(db)


@router.get("/search")
async def search(
    q: str | None = Query(None, max_length=100),
    providers: str | None = None,
    lang: str | None = Query(None, max_length=5),
    genre: int | None = Query(None, ge=1, le=INT32_MAX),
    year: int | None = Query(None, ge=1800, le=2100),
    type: Literal["MOVIE", "SERIES"] | None = None,
    mine: str | None = None,
    sort: Literal["popular", "rating", "newest"] | None = None,
    page: int = Query(1, ge=1, le=1000),
    limit: int = Query(20, ge=1, le=50),
    user: JwtUser | None = Depends(optional_user),
    db: AsyncSession = Depends(get_session),
):
    p = catalog.SearchParams(
        q=q, providers=_int_list(providers), lang=lang, genre=genre, year=year, type=type,
        mine=mine in ("true", "1"), sort=sort, page=page, limit=limit,
    )  # fmt: skip
    uid = user.sub if user else None
    local = await catalog.search(db, p, uid)
    if not p.q or p.page != 1 or p.mine:
        return local
    # Also pull matches from TMDB/TVmaze so any movie or show can be found. If the catalog already has a full
    # page of matches, answer at once and import in the background; otherwise wait briefly for the new titles.
    task = asyncio.create_task(sync_service.import_for_query(p.q))
    _background.add(task)
    task.add_done_callback(_background.discard)
    if local["meta"]["total"] >= p.limit:
        return local
    try:
        await asyncio.wait_for(asyncio.shield(task), LIVE_IMPORT_WAIT_S)
    except Exception:  # noqa: BLE001, S110 - a timeout or failed import must never break the search
        pass
    await db.rollback()  # end the read transaction so the new rows are visible
    return await catalog.search(db, p, uid)


@router.get("/suggest")
async def suggest(q: str = Query(max_length=100), db: AsyncSession = Depends(get_session)):
    q = q.strip()
    return await catalog.suggest(db, q) if len(q) >= 2 else []


@router.get("/discover")
async def discover(
    genres: str | None = Query(None, max_length=200),
    providers: str | None = Query(None, max_length=200),
    exclude: str | None = Query(None, max_length=4000),
    type: Literal["MOVIE", "SERIES"] | None = None,
    max_runtime: int | None = Query(None, ge=1, le=1000),
    mine: bool = False,
    limit: int = Query(12, ge=1, le=30),
    user: JwtUser | None = Depends(optional_user),
    db: AsyncSession = Depends(get_session),
):
    p = catalog.DiscoverParams(
        genres=_int_list(genres), providers=_int_list(providers), exclude=_int_list(exclude),
        type=type, max_runtime=max_runtime, mine=mine, limit=limit,
    )  # fmt: skip
    return await catalog.discover(db, p, user.sub if user else None)


@router.get("/titles/{title_id}")
async def title(title_id: int, user: JwtUser | None = Depends(optional_user), db: AsyncSession = Depends(get_session)):
    if title_id < 1 or title_id > INT32_MAX:
        raise HTTPException(404)
    return await catalog.title_detail(db, title_id, user.sub if user else None)


@router.get("/feed/home")
async def home(user: JwtUser | None = Depends(optional_user), db: AsyncSession = Depends(get_session)):
    return await catalog.home(db, user.sub if user else None)
