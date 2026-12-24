"""Verifies Firebase Auth ID tokens (Google sign-in) against Google's public keys."""

import base64
import json
import re
import time
from typing import Any

import httpx
import jwt

# Google's public keys for Firebase Auth ID tokens.
JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
SKEW = 60  # seconds of clock difference we tolerate

_cache: dict[str, Any] = {"keys": None, "expires": 0.0}


class TokenError(Exception):
    pass


async def _keys(client: httpx.AsyncClient | None = None) -> dict[str, dict]:
    if _cache["keys"] is not None and _cache["expires"] > time.time():
        return _cache["keys"]
    own = client is None
    client = client or httpx.AsyncClient(timeout=10)
    try:
        res = await client.get(JWKS_URL)
    finally:
        if own:
            await client.aclose()
    if res.status_code != 200:
        raise TokenError(f"Could not load Google signing keys ({res.status_code})")
    m = re.search(r"max-age=(\d+)", res.headers.get("cache-control", ""))
    _cache["keys"] = {k["kid"]: k for k in res.json()["keys"]}
    _cache["expires"] = time.time() + (int(m.group(1)) if m else 3600)
    return _cache["keys"]


def reset_key_cache() -> None:
    """Test hook."""
    _cache.update(keys=None, expires=0.0)


def _b64json(part: str) -> dict:
    value = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))
    if not isinstance(value, dict):
        raise ValueError("Token part is not a JSON object")
    return value


async def verify_firebase_id_token(
    token: str, project_id: str, now: float | None = None, client: httpx.AsyncClient | None = None
) -> dict[str, Any]:
    """Checks the token as Firebase documents it: RS256 signed by a current Google key, aud = project id,
    iss = https://securetoken.google.com/<project id>, not expired, issued in the past, non-empty sub.
    Raises TokenError on any failure; returns the claims."""
    now = time.time() if now is None else now
    parts = token.split(".")
    if len(parts) != 3:
        raise TokenError("Malformed token")
    try:
        header = _b64json(parts[0])
    except ValueError as e:
        raise TokenError("Malformed token") from e
    if header.get("alg") != "RS256" or not header.get("kid"):
        raise TokenError("Unexpected token algorithm")
    jwk = (await _keys(client)).get(header["kid"])
    if not jwk:
        raise TokenError("Unknown signing key")
    try:
        # Signature only here; the time and audience rules are checked below, exactly as documented.
        claims = jwt.decode(
            token,
            jwt.PyJWK(jwk, algorithm="RS256").key,
            algorithms=["RS256"],
            options={"verify_aud": False, "verify_iss": False, "verify_exp": False, "verify_iat": False, "verify_nbf": False},
        )
    except jwt.PyJWTError as e:
        raise TokenError("Bad signature") from e
    if claims.get("aud") != project_id:
        raise TokenError("Token is for another project")
    if claims.get("iss") != f"https://securetoken.google.com/{project_id}":
        raise TokenError("Bad issuer")
    if not (isinstance(claims.get("exp"), (int, float)) and claims["exp"] > now - SKEW):
        raise TokenError("Token expired")
    auth_time = claims.get("auth_time")
    if not (isinstance(claims.get("iat"), (int, float)) and claims["iat"] < now + SKEW) or (
        auth_time is not None and not auth_time < now + SKEW
    ):
        raise TokenError("Token issued in the future")
    if not claims.get("sub"):
        raise TokenError("Missing subject")
    return claims
