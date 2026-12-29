"""Public reviews of StreamSphere, one per account, and the number of accounts."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, StrictInt, StringConstraints
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_session, utcnow
from ..models import Review, User
from ..security import JwtUser, current_user, optional_user
from ..serialize import iso

router = APIRouter(prefix="/reviews", tags=["reviews"])
SHOWN = 50


class ReviewIn(BaseModel):
    rating: Annotated[StrictInt, Field(ge=1, le=5)]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]


def _public_name(name: str | None) -> str:
    """Only the first name is public; the email never is."""
    first = (name or "").split()[:1]
    return first[0] if first and "@" not in first[0] else "StreamSphere user"


@router.get("")
async def reviews(user: JwtUser | None = Depends(optional_user), db: AsyncSession = Depends(get_session)):
    ratings = {n: 0 for n in range(1, 6)}
    ratings.update((await db.execute(select(Review.rating, func.count()).group_by(Review.rating))).tuples().all())
    count = sum(ratings.values())
    rows = await db.execute(
        select(Review, User.name).join(User, User.id == Review.user_id).order_by(Review.updated_at.desc()).limit(SHOWN)
    )
    mine = await db.scalar(select(Review).where(Review.user_id == user.sub)) if user else None
    return {
        "users": await db.scalar(select(func.count()).select_from(User)),
        "count": count,
        "average": round(sum(n * c for n, c in ratings.items()) / count, 1) if count else None,
        "ratings": ratings,
        "mine": {"id": mine.id, "rating": mine.rating, "text": mine.text} if mine else None,
        "reviews": [
            {"id": r.id, "name": _public_name(name), "rating": r.rating, "text": r.text, "updatedAt": iso(r.updated_at)}
            for r, name in rows
        ],
    }


@router.put("")
async def save(body: ReviewIn, u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    """Creates the user's review, or replaces the one they have."""
    values = {"rating": body.rating, "text": body.text}
    review_id = await db.scalar(
        insert(Review)
        .values(user_id=u.sub, **values)
        .on_conflict_do_update(index_elements=[Review.user_id], set_={**values, "updatedAt": utcnow()})
        .returning(Review.id)
    )
    await db.commit()
    return {"id": review_id, **values}


@router.delete("/{review_id}", status_code=204)
async def remove(review_id: int, u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    """The author can remove their review; an admin can remove any (spam, abuse)."""
    if not 1 <= review_id <= 2_147_483_647:
        raise HTTPException(404)
    q = delete(Review).where(Review.id == review_id)
    if await db.scalar(select(User.role).where(User.id == u.sub)) != "ADMIN":
        q = q.where(Review.user_id == u.sub)
    result = await db.execute(q)
    await db.commit()
    if not result.rowcount:
        raise HTTPException(404)
    return Response(status_code=204)
