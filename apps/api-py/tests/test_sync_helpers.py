import asyncio

import httpx
import pytest

from app.sync import clients
from app.sync.clients import TmdbClient, TvmazeClient, pool
from app.sync.tvmaze import GENRE_MAP, is_india_ott, lang_code, score, show_to_title, strip_html


def show(**over):
    return {
        "id": 47014,
        "name": "Panchayat",
        "language": "Hindi",
        "status": "Running",
        "weight": 95,
        "premiered": "2020-04-03",
        "averageRuntime": 35,
        "rating": {"average": 8.9},
        "image": {"medium": "m.jpg", "original": "o.jpg"},
        "summary": "<p><b>Panchayat</b> is a comedy &amp; drama.</p>",
        "officialSite": "https://www.primevideo.com/detail/panchayat",
        "webChannel": {"id": 3, "name": "Prime Video", "country": None},
        "genres": ["Comedy", "Drama", "Legal"],
        "_embedded": {
            "images": [{"type": "poster"}, {"type": "background", "main": True, "resolutions": {"original": {"url": "bg.jpg"}}}]
        },
        **over,
    }


@pytest.fixture
def no_sleep(monkeypatch):
    async def instant(_):
        return None

    monkeypatch.setattr(clients.asyncio, "sleep", instant)


# ---------- TVmaze helpers ----------


def test_strips_html_and_decodes_entities():
    assert strip_html("<p><b>A</b> &amp; B&#39;s&nbsp; show</p>") == "A & B's show"
    assert strip_html("") is None
    assert strip_html(None) is None


def test_maps_language_names_to_iso_codes():
    assert lang_code("Hindi") == "hi"
    assert lang_code("Malayalam") == "ml"
    assert lang_code("Swedish") == "sw"
    assert lang_code(None) == "xx"


def test_keeps_global_or_indian_web_channels_with_a_poster():
    assert is_india_ott(show())
    assert is_india_ott(show(webChannel={"id": 1, "name": "JioHotstar", "country": {"code": "IN"}}))
    assert not is_india_ott(show(webChannel={"id": 2, "name": "Hulu", "country": {"code": "US"}}))
    assert not is_india_ott(show(webChannel=None))
    assert not is_india_ott(show(image=None))
    assert not is_india_ott(show(status="In Development"))


def test_boosts_indian_language_shows():
    assert score(show(weight=80)) > score(show(weight=95, language="English"))


def test_maps_a_show_to_title_fields():
    t = show_to_title(show())
    assert t["name"] == "Panchayat"
    assert t["overview"] == "Panchayat is a comedy & drama."
    assert (t["language"], t["runtime"], t["rating"], t["popularity"]) == ("hi", 35, 8.9, 95)
    assert (t["poster_url"], t["backdrop_url"]) == ("m.jpg", "bg.jpg")
    assert t["watch_link"] == "https://www.primevideo.com/detail/panchayat"
    assert t["release_date"].year == 2020
    assert show_to_title(show(officialSite="javascript:alert(1)"))["watch_link"] is None


def test_maps_known_genres_and_ignores_the_rest():
    assert GENRE_MAP["Comedy"] == (35, "Comedy")
    assert "Legal" not in GENRE_MAP


# ---------- HTTP clients ----------


def replies(*responses: httpx.Response):
    seen: list[httpx.Request] = []
    queue = list(responses)

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return queue.pop(0) if len(queue) > 1 else queue[0]

    return httpx.MockTransport(handler), seen


async def test_tvmaze_returns_none_on_404_and_retries_on_429(no_sleep):
    transport, seen = replies(httpx.Response(404), httpx.Response(429), httpx.Response(200, json=[1]))
    async with TvmazeClient(transport=transport) as c:
        assert await c.get("/shows?page=999") is None
        assert await c.get("/shows?page=0") == [1]
    assert len(seen) == 3


def test_tmdb_requires_a_key():
    with pytest.raises(ValueError, match="TMDB_API_KEY"):
        TmdbClient("")


async def test_tmdb_sends_a_v3_key_as_query_param():
    transport, seen = replies(httpx.Response(200, json={"ok": 1}))
    async with TmdbClient("abc", transport=transport) as c:
        await c.get("/genre/movie/list", {"language": "en"})
    assert seen[0].url.params["api_key"] == "abc"


async def test_tmdb_sends_a_v4_token_as_bearer_header():
    transport, seen = replies(httpx.Response(200, json={}))
    async with TmdbClient("x" * 50, transport=transport) as c:
        await c.get("/x")
    assert seen[0].headers["Authorization"].startswith("Bearer ")
    assert "api_key" not in seen[0].url.params


async def test_tmdb_retries_on_429_then_succeeds(no_sleep):
    transport, seen = replies(httpx.Response(429), httpx.Response(200, json={"v": 2}))
    async with TmdbClient("abc", transport=transport) as c:
        assert await c.get("/x") == {"v": 2}
    assert len(seen) == 2


async def test_tmdb_throws_on_404_without_retry():
    transport, seen = replies(httpx.Response(404))
    async with TmdbClient("abc", transport=transport) as c:
        with pytest.raises(RuntimeError, match="TMDB 404"):
            await c.get("/x")
    assert len(seen) == 1


async def test_pool_processes_every_item_with_limited_concurrency():
    active = peak = 0
    seen: list[int] = []

    async def work(i: int) -> None:
        nonlocal active, peak
        active += 1
        peak = max(peak, active)
        await asyncio.sleep(0.001)
        seen.append(i)
        active -= 1

    await pool(range(20), 3, work)
    assert sorted(seen) == list(range(20))
    assert peak == 3
