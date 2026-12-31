"""GET and DELETE /me, PATCH /me/preferences, PUT /me/subscriptions (login required)."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, StrictInt, StrictStr
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..db import get_session
from ..models import Provider, User, UserPreference, UserSubscription
from ..security import JwtUser, current_user
from ..serialize import iso, row

router = APIRouter(prefix="/me", tags=["me"])


Id = Annotated[StrictInt, Field(ge=1, le=2_147_483_647)]  # fits the database's integer columns


class PreferencesIn(BaseModel):
    languages: list[Annotated[StrictStr, Field(max_length=10)]] = Field(max_length=20)
    genreIds: list[Id] = Field(max_length=30)  # noqa: N815 (JSON field name)


class SubscriptionsIn(BaseModel):
    providerIds: list[Id] = Field(max_length=300)  # noqa: N815


@router.get("")
async def me(u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    user = await db.scalar(
        select(User)
        .where(User.id == u.sub)
        .options(selectinload(User.preference), selectinload(User.subscriptions).selectinload(UserSubscription.provider))
    )
    if not user:
        raise HTTPException(401)  # token for an account that no longer exists
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "role": user.role,
        "createdAt": iso(user.created_at),
        "avatarUrl": user.avatar_url,
        "preference": row(user.preference) if user.preference else None,
        # Only which sign-in methods exist; never the password hash or the Google uid.
        "signIn": {"google": bool(user.google_uid), "password": bool(user.password_hash)},
        "subscriptions": [row(s.provider) for s in user.subscriptions],
    }


@router.delete("", status_code=204)
async def delete_account(u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    """Deletes the account; the database removes its preferences, services, watchlist and review with it."""
    await db.execute(delete(User).where(User.id == u.sub))
    await db.commit()
    return Response(status_code=204)


@router.patch("/preferences")
async def preferences(body: PreferencesIn, u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    stmt = (
        insert(UserPreference)
        .values(user_id=u.sub, languages=body.languages, genre_ids=body.genreIds)
        .on_conflict_do_update(
            index_elements=[UserPreference.user_id],
            set_={UserPreference.languages: body.languages, UserPreference.genre_ids: body.genreIds},
        )
        .returning(UserPreference)
    )
    pref = await db.scalar(stmt)
    await db.commit()
    return row(pref)


@router.put("/subscriptions")
async def subscriptions(body: SubscriptionsIn, u: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)):
    ids = list(dict.fromkeys(body.providerIds))
    if await db.scalar(select(func.count()).select_from(Provider).where(Provider.id.in_(ids))) != len(ids):
        raise HTTPException(400, "Unknown provider id")
    # Replace the whole set in one transaction.
    await db.execute(delete(UserSubscription).where(UserSubscription.user_id == u.sub))
    if ids:
        await db.execute(insert(UserSubscription).values([{"user_id": u.sub, "provider_id": i} for i in ids]))
    await db.commit()
    return {"providerIds": body.providerIds}
