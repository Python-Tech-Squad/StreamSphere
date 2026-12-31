"""Watchlist and watch history (login required)."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, StrictInt
from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..catalog import offers
from ..db import get_session, utcnow
from ..models import WATCH_STATUSES, Availability, Title, UserSubscription, WatchlistItem
from ..security import JwtUser, current_user
from ..serialize import iso, row

router = APIRouter(prefix="/watchlist", tags=["watchlist"])
INT32_MAX = 2_147_483_647
Status = Literal["WANT", "WATCHING", "WATCHED"]


class AddIn(BaseModel):
    titleId: StrictInt  # noqa: N815 (JSON field name)
    status: Status | None = None


class StatusIn(BaseModel):
    status: Status


def _watched_at(status: str | None):
    """The watch time is kept only while the status is WATCHED; it drives the watch history."""
    return utcnow() if status == "WATCHED" else None


@router.get("")
async def list_items(status: str | None = None, u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    q = (
        select(WatchlistItem)
        .where(WatchlistItem.user_id == u.sub)
        .options(selectinload(WatchlistItem.title).selectinload(Title.availability).selectinload(Availability.provider))
    )
    if status in WATCH_STATUSES:
        q = q.where(WatchlistItem.status == status)
    if status == "WATCHED":
        q = q.order_by(WatchlistItem.watched_at.desc().nulls_last(), WatchlistItem.added_at.desc())
    else:
        q = q.order_by(WatchlistItem.added_at.desc())
    items = (await db.scalars(q)).all()
    mine = set(await db.scalars(select(UserSubscription.provider_id).where(UserSubscription.user_id == u.sub)))
    return [
        {
            "status": i.status,
            "addedAt": iso(i.added_at),
            "updatedAt": iso(i.updated_at),
            "watchedAt": iso(i.watched_at),
            "title": {
                "id": i.title.id,
                "name": i.title.name,
                "type": i.title.type,
                "posterUrl": i.title.poster_url,
                "year": i.title.release_date.year if i.title.release_date else None,
                "rating": i.title.rating,
                "providers": [
                    {
                        "id": a.provider.id,
                        "name": a.provider.name,
                        "logoUrl": a.provider.logo_url,
                        "offerType": a.offer_type,
                        "owned": a.provider_id in mine,
                    }
                    for a in offers(i.title)
                ],
            },
        }
        for i in items
    ]


@router.post("", status_code=201)
async def add(body: AddIn, u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    if not 1 <= body.titleId <= INT32_MAX or not await db.get(Title, body.titleId):
        raise HTTPException(404, "Title not found")
    status = body.status or "WANT"
    watched_at = _watched_at(body.status)
    # Upsert: one row per user and title, so the same title can never be added twice.
    stmt = (
        insert(WatchlistItem)
        .values(user_id=u.sub, title_id=body.titleId, status=status, watched_at=watched_at)
        .on_conflict_do_update(
            index_elements=[WatchlistItem.user_id, WatchlistItem.title_id],
            set_={WatchlistItem.status: status, WatchlistItem.watched_at: watched_at, WatchlistItem.updated_at: utcnow()},
        )
        .returning(WatchlistItem)
    )
    item = await db.scalar(stmt)
    await db.commit()
    return row(item)


@router.patch("/{title_id}")
async def set_status(title_id: int, body: StatusIn, u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    if not 1 <= title_id <= INT32_MAX:
        raise HTTPException(404)
    result = await db.execute(
        update(WatchlistItem)
        .where(WatchlistItem.user_id == u.sub, WatchlistItem.title_id == title_id)
        .values(status=body.status, watched_at=_watched_at(body.status), updated_at=utcnow())
    )
    await db.commit()
    if not result.rowcount:
        raise HTTPException(404)
    return {"titleId": title_id, "status": body.status}


@router.delete("/{title_id}", status_code=204)
async def remove(title_id: int, u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    if 1 <= title_id <= INT32_MAX:
        await db.execute(delete(WatchlistItem).where(WatchlistItem.user_id == u.sub, WatchlistItem.title_id == title_id))
        await db.commit()
    return Response(status_code=204)
