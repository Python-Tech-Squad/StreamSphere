"""POST /auth/register, /auth/login, /auth/google."""

import re
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import AfterValidator, BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import get_settings
from ..db import get_session, utcnow
from ..firebase import TokenError, verify_firebase_id_token
from ..models import User, UserPreference
from ..ratelimit import AUTH_LIMIT, limiter
from ..security import DUMMY_HASH, check_password, create_token, hash_password

router = APIRouter(prefix="/auth", tags=["auth"])

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s.]+$")


def _email(v: str) -> str:
    if len(v) > 254 or not _EMAIL.match(v):
        raise ValueError("must be an email")
    return v


Email = Annotated[str, AfterValidator(_email)]


class RegisterIn(BaseModel):
    email: Email
    password: str = Field(min_length=8, max_length=72)
    name: str | None = Field(default=None, max_length=60)


class LoginIn(BaseModel):
    email: Email
    password: str = Field(max_length=1024)


class GoogleIn(BaseModel):
    idToken: str = Field(min_length=20, max_length=4096)  # noqa: N815 (JSON field name)


def _issue(user: User) -> dict:
    token = create_token(user.id, user.email, user.role)
    return {"token": token, "user": {"id": user.id, "email": user.email, "name": user.name, "role": user.role}}


async def _by(db: AsyncSession, **where) -> User | None:
    return await db.scalar(select(User).filter_by(**where))


@router.post("/register", status_code=201)
@limiter.limit(AUTH_LIMIT)
async def register(request: Request, body: RegisterIn, db: AsyncSession = Depends(get_session)):
    email = body.email.lower()
    if await _by(db, email=email):
        raise HTTPException(409, "Email already registered")
    user = User(email=email, name=body.name, password_hash=hash_password(body.password))
    user.preference = UserPreference(languages=[], genre_ids=[])
    db.add(user)
    try:
        await db.commit()
    except IntegrityError as e:  # the same email registered twice at the same moment
        await db.rollback()
        raise HTTPException(409, "Email already registered") from e
    return _issue(user)


@router.post("/login")
@limiter.limit(AUTH_LIMIT)
async def login(request: Request, body: LoginIn, db: AsyncSession = Depends(get_session)):
    user = await _by(db, email=body.email.lower())
    if user and not user.password_hash:
        raise HTTPException(401, "This account uses Google sign-in. Continue with Google instead.")
    if not user:
        check_password(body.password, DUMMY_HASH)  # same time as a wrong password: does not reveal unknown emails
    if not user or not check_password(body.password, user.password_hash or ""):
        raise HTTPException(401, "Invalid credentials")  # same message either way: does not reveal which emails exist
    return _issue(user)


@router.post("/google")
@limiter.limit(AUTH_LIMIT)
async def google(request: Request, body: GoogleIn, db: AsyncSession = Depends(get_session)):
    """Google sign-in via Firebase Auth: verifies the ID token, then finds the user by Google uid,
    links an existing account with the same verified email, or creates a new one."""
    project_id = get_settings().firebase_project_id
    if not project_id:
        raise HTTPException(503, "Google sign-in is not configured")
    try:
        claims = await verify_firebase_id_token(body.idToken, project_id)
    except TokenError as e:
        raise HTTPException(401, "Google sign-in failed. Please try again.") from e
    if (
        (claims.get("firebase") or {}).get("sign_in_provider") != "google.com"
        or not claims.get("email")
        or claims.get("email_verified") is not True
    ):
        raise HTTPException(401, "A verified Google email is required")
    email = claims["email"].lower()
    picture = claims.get("picture")
    # Keep the Google profile photo current; only accept an https URL.
    avatar_url = picture if isinstance(picture, str) and picture.startswith("https://") else None

    by_uid = await _by(db, google_uid=claims["sub"])
    if by_uid:
        if by_uid.avatar_url != avatar_url:
            by_uid.avatar_url = avatar_url
            await db.commit()
        return _issue(by_uid)

    by_email = await _by(db, email=email)
    if by_email:
        if by_email.google_uid:
            raise HTTPException(409, "This email is linked to a different Google account")
        # Google proved ownership of this email, but the password was never verified, so whoever set it may not be
        # the owner. Remove it on linking; the owner can keep signing in with Google.
        by_email.google_uid = claims["sub"]
        by_email.password_hash = None
        by_email.avatar_url = avatar_url
        # Sign out every session made with the old password: whoever set it keeps no access.
        by_email.tokens_valid_after = utcnow()
        await db.commit()
        return _issue(by_email)

    user = User(email=email, name=claims.get("name"), google_uid=claims["sub"], avatar_url=avatar_url)
    user.preference = UserPreference(languages=[], genre_ids=[])
    db.add(user)
    await db.commit()
    return _issue(user)
