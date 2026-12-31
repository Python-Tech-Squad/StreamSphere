"""End-to-end API tests against a real PostgreSQL database (TEST_DATABASE_URL). It is emptied first."""

import asyncio
import os
from datetime import datetime, timedelta

import httpx
import pytest
from alembic.config import Config
from sqlalchemy import delete, func, select, text, update

from alembic import command
from app.db import session_factory, utcnow
from app.main import app
from app.models import Availability, Genre, Provider, Review, SyncLog, Title, TitleGenre, User, UserPreference, WatchlistItem
from app.ratelimit import limiter
from app.sync.service import sync_service

pytestmark = [
    pytest.mark.integration,
    pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="set TEST_DATABASE_URL to run integration tests"),
]
API = "/api/v1"
state: dict = {}


@pytest.fixture(scope="module")
async def client():
    # Create the schema with the same migration a fresh install uses.
    cfg = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    await asyncio.to_thread(command.upgrade, cfg, "head")  # alembic runs its own event loop
    async with session_factory()() as db:
        await db.execute(text('TRUNCATE "User", "Title", "Provider", "Genre", "Person", "SyncLog" RESTART IDENTITY CASCADE'))
        netflix = Provider(tmdb_id=8, name="Netflix", priority=1)
        db.add_all([netflix, Genre(id=53, name="Thriller")])
        await db.flush()
        kantara = Title(
            tmdb_id=1, type="MOVIE", name="Kantara", language="kn", popularity=99, rating=8.2, release_date=datetime(2022, 9, 30)
        )
        db.add_all([kantara, Title(tmdb_id=2, type="SERIES", name="Panchayat", language="hi", popularity=50)])
        await db.flush()
        db.add_all(
            [
                TitleGenre(title_id=kantara.id, genre_id=53),
                Availability(title_id=kantara.id, provider_id=netflix.id, offer_type="FLATRATE"),
            ]
        )
        await db.commit()
        state["title_id"] = kantara.id
    limiter.reset()
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as c:
        yield c


def auth() -> dict:
    return {"Authorization": f"Bearer {state['token']}"}


async def test_registers_rejects_duplicates_and_weak_passwords_logs_in(client):
    reg = await client.post(f"{API}/auth/register", json={"email": "Test@Example.com", "password": "password123"})
    assert reg.status_code == 201
    assert reg.json()["user"]["email"] == "test@example.com"
    assert "passwordHash" not in reg.json()["user"]
    assert (
        await client.post(f"{API}/auth/register", json={"email": "test@example.com", "password": "password123"})
    ).status_code == 409
    assert (await client.post(f"{API}/auth/register", json={"email": "x@example.com", "password": "short"})).status_code == 400
    login = await client.post(f"{API}/auth/login", json={"email": "test@example.com", "password": "password123"})
    assert login.status_code == 200
    state["token"] = login.json()["token"]
    bad = await client.post(f"{API}/auth/login", json={"email": "test@example.com", "password": "wrong-pass"})
    assert bad.status_code == 401 and bad.json()["message"] == "Invalid credentials"


async def test_google_sign_in_is_off_without_a_firebase_project(client):
    r = await client.post(f"{API}/auth/google", json={"idToken": "x" * 40})
    assert r.status_code == 503


async def test_searches_by_name_language_and_type(client):
    r = (await client.get(f"{API}/search?q=kant&page=2")).json()  # page 2: no live import
    assert r["meta"]["total"] == 1
    r = (await client.get(f"{API}/search?lang=kn")).json()
    assert r["data"][0]["name"] == "Kantara" and r["data"][0]["year"] == 2022
    assert r["data"][0]["providers"][0]["name"] == "Netflix"
    assert (await client.get(f"{API}/search?lang=hi")).json()["data"][0]["name"] == "Panchayat"
    assert (await client.get(f"{API}/search?type=SERIES")).json()["meta"]["total"] == 1
    assert (await client.get(f"{API}/search?limit=500")).status_code == 400


async def test_suggests_titles_while_typing(client):
    async def names(q):
        return [t["name"] for t in (await client.get(f"{API}/suggest", params={"q": q})).json()]

    assert await names("kan") == ["Kantara"]
    assert await names("chay") == ["Panchayat"]  # also inside the name
    assert await names("k") == [] and await names("%%") == []
    assert (await client.get(f"{API}/suggest")).status_code == 400


async def test_discover_follows_the_choices(client):
    async def names(**params):
        r = await client.get(f"{API}/discover", params=params)
        assert r.status_code == 200
        return sorted(t["name"] for t in r.json())

    assert await names() == []  # nothing to swipe without a poster
    async with session_factory()() as db:
        await db.execute(update(Title).values(poster_url="https://example.com/p.jpg"))
        await db.execute(update(Title).where(Title.name == "Kantara").values(runtime=148))
        await db.commit()
    provider = (await client.get(f"{API}/providers")).json()[0]["id"]
    assert await names() == ["Kantara", "Panchayat"]
    assert await names(genres="53,80") == ["Kantara"]
    assert await names(providers=provider) == ["Kantara"]
    assert await names(type="SERIES") == ["Panchayat"]
    assert await names(max_runtime=148) == ["Kantara"] and await names(max_runtime=120) == []
    assert await names(exclude=state["title_id"]) == ["Panchayat"]
    assert (await client.get(f"{API}/discover?type=GAME")).status_code == 400


async def test_filters_by_release_year(client):
    async def names(**params):
        r = await client.get(f"{API}/search", params=params)
        assert r.status_code == 200
        return [t["name"] for t in r.json()["data"]]

    provider = (await client.get(f"{API}/providers")).json()[0]["id"]
    genre = next(g["id"] for g in (await client.get(f"{API}/genres")).json() if g["name"] == "Thriller")
    assert await names(year=2022) == ["Kantara"]
    assert await names(year=2021) == [] and await names(year=2023) == []
    # Genre, release year and platform together.
    assert await names(year=2022, genre=genre, providers=provider) == ["Kantara"]
    assert await names(year=2021, genre=genre, providers=provider) == []
    for bad in ("abc", 1799, 2101):
        assert (await client.get(f"{API}/search", params={"year": bad})).status_code == 400


async def test_year_filter_includes_both_ends_of_the_year(client):
    async def move_to(date):
        async with session_factory()() as db:
            await db.execute(update(Title).where(Title.id == state["title_id"]).values(release_date=date))
            await db.commit()

    async def total(year):
        return (await client.get(f"{API}/search", params={"year": year, "lang": "kn"})).json()["meta"]["total"]

    try:
        await move_to(datetime(2022, 1, 1))
        assert [await total(y) for y in (2021, 2022, 2023)] == [0, 1, 0]
        await move_to(datetime(2022, 12, 31, 23, 59, 59))
        assert [await total(y) for y in (2021, 2022, 2023)] == [0, 1, 0]
    finally:
        await move_to(datetime(2022, 9, 30))


async def test_returns_title_detail_and_404_for_unknown_ids(client):
    r = (await client.get(f"{API}/titles/{state['title_id']}")).json()
    assert r["genres"][0]["name"] == "Thriller"
    assert r["availability"][0]["provider"]["name"] == "Netflix"
    assert r["releaseDate"] == "2022-09-30T00:00:00.000Z"
    assert (await client.get(f"{API}/titles/999999")).status_code == 404
    assert (await client.get(f"{API}/titles/99999999999")).status_code == 404
    assert (await client.get(f"{API}/titles/abc")).status_code == 400


async def test_returns_the_home_feed(client):
    assert len((await client.get(f"{API}/feed/home")).json()["trending"]) == 2


async def test_requires_auth(client):
    assert (await client.get(f"{API}/watchlist")).status_code == 401
    assert (await client.get(f"{API}/me")).status_code == 401


async def test_me_hides_secrets(client):
    me = (await client.get(f"{API}/me", headers=auth())).json()
    assert me["email"] == "test@example.com"
    assert me["signIn"] == {"google": False, "password": True}
    assert "passwordHash" not in me and "googleUid" not in me


async def test_saves_subscriptions_and_filters_my_services(client):
    providers = (await client.get(f"{API}/providers")).json()
    ok = await client.put(f"{API}/me/subscriptions", headers=auth(), json={"providerIds": [providers[0]["id"]]})
    assert ok.status_code == 200
    bad = await client.put(f"{API}/me/subscriptions", headers=auth(), json={"providerIds": [424242]})
    assert bad.status_code == 400
    mine = (await client.get(f"{API}/search?mine=true", headers=auth())).json()
    assert [t["name"] for t in mine["data"]] == ["Kantara"]


async def test_watchlist_add_update_history_remove(client):
    tid = state["title_id"]
    assert (await client.post(f"{API}/watchlist", headers=auth(), json={"titleId": tid})).status_code == 201
    assert (await client.post(f"{API}/watchlist", headers=auth(), json={"titleId": 999999})).status_code == 404
    assert (await client.patch(f"{API}/watchlist/{tid}", headers=auth(), json={"status": "WATCHED"})).status_code == 200
    left = (await client.get(f"{API}/discover", headers=auth())).json()
    assert tid not in [t["id"] for t in left]  # already saved, so not suggested again
    items = (await client.get(f"{API}/watchlist?status=WATCHED", headers=auth())).json()
    assert items[0]["title"]["providers"][0]["owned"] is True
    assert items[0]["watchedAt"] is not None  # drives the watch history
    assert (await client.get(f"{API}/titles/{tid}", headers=auth())).json()["inWatchlist"] == "WATCHED"
    await client.patch(f"{API}/watchlist/{tid}", headers=auth(), json={"status": "WATCHING"})
    assert (await client.get(f"{API}/watchlist", headers=auth())).json()[0]["watchedAt"] is None
    assert (await client.delete(f"{API}/watchlist/{tid}", headers=auth())).status_code == 204
    assert (await client.get(f"{API}/watchlist", headers=auth())).json() == []


async def test_admin_routes_forbid_non_admins_and_allow_admins(client):
    assert (await client.get(f"{API}/admin/stats", headers=auth())).status_code == 403
    async with session_factory()() as db:
        await db.execute(text("""UPDATE "User" SET role = 'ADMIN' WHERE email = 'test@example.com'"""))
        await db.commit()
    r = await client.get(f"{API}/admin/stats", headers=auth())
    assert r.status_code == 200
    assert r.json() | {"syncRunning": False} == {"titles": 2, "providers": 1, "users": 1, "syncRunning": False}


async def test_rate_limits_sign_in(client):
    limiter.reset()
    codes = [
        (await client.post(f"{API}/auth/login", json={"email": "test@example.com", "password": "wrong-pass"})).status_code
        for _ in range(11)
    ]
    assert codes[:10] == [401] * 10 and codes[10] == 429
    limiter.reset()


async def test_rate_limit_ignores_a_fake_forwarded_for_header(client):
    limiter.reset()
    body = {"email": "test@example.com", "password": "wrong-pass"}
    codes = [
        (await client.post(f"{API}/auth/login", json=body, headers={"X-Forwarded-For": f"203.0.113.{i}"})).status_code
        for i in range(11)
    ]
    assert codes[10] == 429
    # Behind Render, Cloudflare's CF-Connecting-IP names the visitor, so another visitor has their own limit.
    other = await client.post(f"{API}/auth/login", json=body, headers={"CF-Connecting-IP": "198.51.100.7"})
    assert other.status_code == 401
    limiter.reset()


async def test_rejects_numbers_too_big_for_the_database(client):
    assert (await client.get(f"{API}/search", params={"genre": 3_000_000_000})).status_code == 400
    assert (await client.get(f"{API}/search", params={"page": 1001})).status_code == 400
    assert (await client.get(f"{API}/search", params={"providers": "99999999999"})).status_code == 200
    r = await client.put(f"{API}/me/subscriptions", json={"providerIds": [3_000_000_000]}, headers=auth())
    assert r.status_code == 400


async def test_google_link_signs_out_sessions_made_with_the_old_password(client, monkeypatch):
    from types import SimpleNamespace

    from app.routers import auth as auth_routes

    reg = await client.post(f"{API}/auth/register", json={"email": "victim@example.com", "password": "set-by-someone"})
    old = {"Authorization": f"Bearer {reg.json()['token']}"}
    assert (await client.get(f"{API}/me", headers=old)).status_code == 200

    async def fake_verify(_token, _project):
        return {
            "sub": "google-uid-victim",
            "email": "victim@example.com",
            "email_verified": True,
            "firebase": {"sign_in_provider": "google.com"},
        }

    monkeypatch.setattr(auth_routes, "get_settings", lambda: SimpleNamespace(firebase_project_id="demo"))
    monkeypatch.setattr(auth_routes, "verify_firebase_id_token", fake_verify)
    linked = await client.post(f"{API}/auth/google", json={"idToken": "x" * 40})
    assert linked.status_code == 200
    assert (await client.get(f"{API}/me", headers=old)).status_code == 401
    new = {"Authorization": f"Bearer {linked.json()['token']}"}
    assert (await client.get(f"{API}/me", headers=new)).json()["signIn"] == {"google": True, "password": False}
    login = await client.post(f"{API}/auth/login", json={"email": "victim@example.com", "password": "set-by-someone"})
    assert login.status_code == 401


async def test_sends_security_headers(client):
    r = await client.get(f"{API}/genres")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert "default-src 'self'" in r.headers["content-security-policy"]


async def new_user(client, email, name=None):
    limiter.reset()
    r = await client.post(f"{API}/auth/register", json={"email": email, "password": "long-enough-1", "name": name})
    return {"Authorization": f"Bearer {r.json()['token']}"}


async def test_reviews_are_public_one_per_user_and_hide_private_details(client):
    asha = await new_user(client, "asha@example.com", "Asha Rao")
    ravi = await new_user(client, "ravi@example.com")
    empty = (await client.get(f"{API}/reviews")).json()
    assert (empty["count"], empty["average"], empty["reviews"], empty["mine"]) == (0, None, [], None)

    assert (await client.put(f"{API}/reviews", json={"rating": 5, "text": "Great"})).status_code == 401
    for bad in ({"rating": 0, "text": "Great"}, {"rating": 6, "text": "Great"}, {"rating": 5, "text": "    "}, {"rating": 5}):
        assert (await client.put(f"{API}/reviews", headers=asha, json=bad)).status_code == 400
    await client.put(f"{API}/reviews", headers=asha, json={"rating": 2, "text": "First try"})
    await client.put(f"{API}/reviews", headers=asha, json={"rating": 4, "text": " Useful "})  # replaces the first
    await client.put(f"{API}/reviews", headers=ravi, json={"rating": 5, "text": "Nice work"})

    r = await client.get(f"{API}/reviews", headers=asha)
    body = r.json()
    assert (body["count"], body["average"]) == (2, 4.5)
    assert body["ratings"] == {"1": 0, "2": 0, "3": 0, "4": 1, "5": 1}
    assert body["users"] >= 2
    assert body["mine"]["text"] == "Useful"
    assert [x["name"] for x in body["reviews"]] == ["StreamSphere user", "Asha"]
    assert "@example.com" not in r.text and "Rao" not in r.text

    # Only the author or an admin can remove a review.
    url = f"{API}/reviews/{body['mine']['id']}"
    assert (await client.delete(url, headers=ravi)).status_code == 404
    async with session_factory()() as db:
        await db.execute(update(User).where(User.email == "ravi@example.com").values(role="ADMIN"))
        await db.commit()
    assert (await client.delete(url, headers=ravi)).status_code == 204
    assert (await client.get(f"{API}/reviews")).json()["count"] == 1


async def test_deleting_an_account_removes_all_its_data(client):
    h = await new_user(client, "gone@example.com", "Gone")
    user_id = (await client.get(f"{API}/me", headers=h)).json()["id"]
    provider = (await client.get(f"{API}/providers")).json()[0]["id"]
    await client.put(f"{API}/me/subscriptions", headers=h, json={"providerIds": [provider]})
    await client.post(f"{API}/watchlist", headers=h, json={"titleId": state["title_id"]})
    await client.put(f"{API}/reviews", headers=h, json={"rating": 3, "text": "Bye bye"})

    assert (await client.delete(f"{API}/me")).status_code == 401
    assert (await client.delete(f"{API}/me", headers=h)).status_code == 204
    assert (await client.get(f"{API}/me", headers=h)).status_code == 401
    async with session_factory()() as db:
        assert await db.get(User, user_id) is None
        for model in (Review, WatchlistItem, UserPreference):
            assert await db.scalar(select(func.count()).select_from(model).where(model.user_id == user_id)) == 0


@pytest.mark.parametrize(
    ("logs", "runs"),
    [
        ([], 0),  # never synced: the first import is started by hand
        ([("SUCCESS", 2)], 0),
        ([("SUCCESS", 48)], 1),
        ([("SUCCESS", 48), ("FAILED", 2)], 1),
        ([("SUCCESS", 48), ("SUCCESS", 2)], 0),
    ],
)
async def test_catches_up_only_when_the_nightly_sync_was_missed(client, monkeypatch, logs, runs):
    calls = []

    async def fake_sync():
        calls.append(1)

    monkeypatch.setattr(sync_service, "run_safely", fake_sync)
    async with session_factory()() as db:
        await db.execute(delete(SyncLog))
        for status, hours in logs:
            db.add(SyncLog(job="catalog:tvmaze", status=status, finished_at=utcnow() - timedelta(hours=hours)))
        await db.commit()
    await sync_service.catch_up()
    assert len(calls) == runs
