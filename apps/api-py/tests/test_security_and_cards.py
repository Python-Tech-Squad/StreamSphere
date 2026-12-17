from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import jwt

from app.catalog import to_card
from app.config import get_settings
from app.security import check_password, create_token, decode_token, hash_password
from app.serialize import iso


def test_hashes_and_checks_passwords():
    h = hash_password("password123")
    assert h.startswith("$2b$10$") and "password123" not in h
    assert check_password("password123", h)
    assert not check_password("wrong-pass", h)
    assert not check_password("x", "not-a-hash")


def test_accepts_hashes_made_by_the_old_node_api():
    # bcryptjs writes $2a$ hashes; existing users must still be able to sign in.
    old = hash_password("hello-world").replace("$2b$", "$2a$", 1)
    assert check_password("hello-world", old)


def test_token_round_trip():
    user = decode_token(create_token("u1", "a@b.com", "ADMIN"))
    assert user and (user.sub, user.email, user.role) == ("u1", "a@b.com", "ADMIN")


def test_rejects_forged_expired_and_garbage_tokens():
    secret = get_settings().jwt_secret
    now = datetime.now(timezone.utc)
    forged = jwt.encode({"sub": "u1", "role": "ADMIN", "exp": now + timedelta(days=1)}, "x" * 40, algorithm="HS256")
    expired = jwt.encode({"sub": "u1", "exp": now - timedelta(seconds=5)}, secret, algorithm="HS256")
    none_alg = jwt.encode({"sub": "u1", "exp": now + timedelta(days=1)}, None, algorithm="none")
    for bad in (forged, expired, none_alg, "garbage"):
        assert decode_token(bad) is None


def test_iso_matches_javascript_dates():
    assert iso(datetime(2022, 9, 30)) == "2022-09-30T00:00:00.000Z"
    assert iso(datetime(2026, 1, 2, 3, 4, 5, 678900)) == "2026-01-02T03:04:05.678Z"
    assert iso(None) is None


def provider(pid: int, name: str, priority: int):
    return SimpleNamespace(id=pid, name=name, logo_url=None, priority=priority)


def test_card_lists_each_platform_once_best_known_first():
    netflix, prime = provider(1, "Netflix", 2), provider(2, "Prime Video", 1)
    t = SimpleNamespace(
        id=7, name="Kantara", type="MOVIE", language="kn", release_date=datetime(2022, 9, 30), backdrop_url=None,
        overview=None, rating=8.2, poster_url="p.jpg",
        availability=[
            SimpleNamespace(provider=netflix, offer_type="FLATRATE"),
            SimpleNamespace(provider=prime, offer_type="RENT"),
            SimpleNamespace(provider=prime, offer_type="BUY"),
        ],
    )  # fmt: skip
    card = to_card(t)
    assert card["year"] == 2022
    assert [(p["name"], p["offerType"]) for p in card["providers"]] == [("Prime Video", "RENT"), ("Netflix", "FLATRATE")]
