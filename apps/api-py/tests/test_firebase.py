import base64
import json

import httpx
import pytest
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from jwt.algorithms import RSAAlgorithm

from app.firebase import TokenError, reset_key_cache, verify_firebase_id_token

P = "demo-project"
NOW = 1_800_000_000
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER = rsa.generate_private_key(public_exponent=65537, key_size=2048)
JWK = {**json.loads(RSAAlgorithm.to_jwk(KEY.public_key())), "kid": "k1", "alg": "RS256", "use": "sig"}


def b64(o: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(o).encode()).rstrip(b"=").decode()


def token(claims: dict | None = None, header: dict | None = None, key=KEY) -> str:
    h = b64({"alg": "RS256", "kid": "k1", **(header or {})})
    p = b64(
        {
            "aud": P,
            "iss": f"https://securetoken.google.com/{P}",
            "sub": "uid-1",
            "iat": NOW - 10,
            "auth_time": NOW - 10,
            "exp": NOW + 3600,
            "email": "a@b.com",
            "email_verified": True,
            "firebase": {"sign_in_provider": "google.com"},
            **(claims or {}),
        }
    )
    sig = key.sign(f"{h}.{p}".encode(), padding.PKCS1v15(), hashes.SHA256())
    return f"{h}.{p}.{base64.urlsafe_b64encode(sig).rstrip(b'=').decode()}"


def keys_client() -> httpx.AsyncClient:
    return httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda _: httpx.Response(200, json={"keys": [JWK]}, headers={"cache-control": "max-age=60"})
        )
    )


async def check(t: str) -> dict:
    async with keys_client() as client:
        return await verify_firebase_id_token(t, P, NOW, client)


@pytest.fixture(autouse=True)
def _fresh_keys():
    reset_key_cache()


async def test_accepts_a_valid_token():
    claims = await check(token())
    assert claims["sub"] == "uid-1" and claims["email"] == "a@b.com"


@pytest.mark.parametrize(
    "bad",
    [
        token({"aud": "other"}),
        token({"iss": "https://evil.example"}),
        token({"exp": NOW - 3600}),
        token({"iat": NOW + 3600}),
        token({"sub": ""}),
        token({}, {"kid": "nope"}),
        token({}, {"alg": "none"}),
        token({}, {}, OTHER),
        "abc.def",
    ],
    ids=["wrong audience", "wrong issuer", "expired", "issued in the future", "empty subject", "unknown key id",
         "alg none", "signed by another key", "malformed"],
)  # fmt: skip
async def test_rejects_bad_tokens(bad: str):
    with pytest.raises(TokenError):
        await check(bad)


async def test_rejects_a_payload_changed_after_signing():
    h, _, s = token().split(".")
    forged = b64({"aud": P, "iss": f"https://securetoken.google.com/{P}", "sub": "admin", "iat": NOW, "exp": NOW + 60})
    with pytest.raises(TokenError, match="Bad signature"):
        await check(f"{h}.{forged}.{s}")


async def test_rejects_a_token_whose_header_is_not_an_object():
    # "W10" is base64 for "[]": a list must fail as a bad token, not crash the server.
    with pytest.raises(TokenError):
        await verify_firebase_id_token("W10.e30." + "x" * 20, P, now=NOW)
