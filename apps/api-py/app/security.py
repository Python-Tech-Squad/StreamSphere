"""Passwords (bcrypt), login tokens (JWT) and the route guards used as FastAPI dependencies."""

from dataclasses import dataclass
from datetime import timedelta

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


def create_token(user_id: str, email: str, role: str) -> str:
    now = utcnow()
    payload = {"sub": user_id, "email": email, "role": role, "iat": now, "exp": now + TOKEN_TTL}
    return jwt.encode(payload, get_settings().jwt_secret, algorithm="HS256")


def decode_token(token: str) -> JwtUser | None:
    try:
        p = jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"], options={"require": ["exp", "sub"]})
        return JwtUser(sub=p["sub"], email=p.get("email", ""), role=p.get("role", "USER"))
    except jwt.PyJWTError:
        return None


# ---------- guards ----------


async def optional_user(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> JwtUser | None:
    """Attaches the user when a valid token is sent; never blocks."""
    return decode_token(creds.credentials) if creds else None


async def current_user(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> JwtUser:
    """Requires a valid token (401 otherwise)."""
    user = decode_token(creds.credentials) if creds else None
    if not user:
        raise HTTPException(401)
    return user


async def admin_user(user: JwtUser = Depends(current_user), db: AsyncSession = Depends(get_session)) -> JwtUser:
    """Requires the ADMIN role, read from the database so a demoted admin loses access at once (403 otherwise)."""
    role = await db.scalar(select(User.role).where(User.id == user.sub))
    if role != "ADMIN":
        raise HTTPException(403)
    return user
