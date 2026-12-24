"""Passwords (bcrypt), login tokens (JWT) and the route guards used as FastAPI dependencies."""

import time
from dataclasses import dataclass
from datetime import timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .config import get_settings
from .db import get_session, utcnow
from .models import User

TOKEN_TTL = timedelta(days=7)
_bearer = HTTPBearer(auto_error=False)  # also adds the "Authorize" button to the API docs


# ---------- passwords ----------


def _pw(password: str) -> bytes:
    # bcrypt only uses the first 72 bytes; cut there explicitly (the old API's bcryptjs did the same).
    return password.encode("utf-8")[:72]


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_pw(password), bcrypt.gensalt(rounds=10)).decode()


# Checked when the email is unknown, so a wrong email takes as long as a wrong password.
DUMMY_HASH = bcrypt.hashpw(b"not-a-real-password", bcrypt.gensalt(rounds=10)).decode()


def check_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(_pw(password), password_hash.encode())
    except ValueError:
        return False


# ---------- tokens ----------


@dataclass(frozen=True)
class JwtUser:
    sub: str
    email: str
    role: str
    iat: float = 0


def create_token(user_id: str, email: str, role: str) -> str:
    now = utcnow()
    # iat keeps fractions of a second, so a token made just after a Google link is told apart from one made just before.
    payload = {"sub": user_id, "email": email, "role": role, "iat": time.time(), "exp": now + TOKEN_TTL}
    return jwt.encode(payload, get_settings().jwt_secret, algorithm="HS256")


def decode_token(token: str) -> JwtUser | None:
    try:
        p = jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"], options={"require": ["exp", "sub"]})
        return JwtUser(sub=p["sub"], email=p.get("email", ""), role=p.get("role", "USER"), iat=float(p.get("iat", 0)))
    except (jwt.PyJWTError, TypeError, ValueError):
        return None


async def _still_valid(user: JwtUser, db: AsyncSession) -> bool:
    """The account must still exist, and the token must not predate a Google link that removed the password."""
    found = (await db.execute(select(User.id, User.tokens_valid_after).where(User.id == user.sub))).first()
    if not found:
        return False
    valid_after = found[1]
    return valid_after is None or user.iat >= valid_after.replace(tzinfo=timezone.utc).timestamp()


# ---------- guards ----------


async def optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer), db: AsyncSession = Depends(get_session)
) -> JwtUser | None:
    """Attaches the user when a valid token is sent; never blocks."""
    user = decode_token(creds.credentials) if creds else None
    return user if user and await _still_valid(user, db) else None


async def current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer), db: AsyncSession = Depends(get_session)
) -> JwtUser:
    """Requires a valid token for an account that still exists (401 otherwise)."""
    user = decode_token(creds.credentials) if creds else None
    if not user or not await _still_valid(user, db):
        raise HTTPException(401)
    return user


async def admin_user(user: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)) -> JwtUser:
    """Requires the ADMIN role, read from the database so a demoted admin loses access at once (403 otherwise)."""
    role = await db.scalar(select(User.role).where(User.id == user.sub))
    if role != "ADMIN":
        raise HTTPException(403)
    return user
