"""OMDb mapping and client behaviour (no network, no database)."""

from datetime import datetime

import httpx
import pytest

from app.sync.omdb import OmdbClient, OmdbLimitError, detail_to_title, genres_for, parse_released, parse_runtime

KANTARA = {
    "Title": "Kantara",
    "Year": "2022",
    "Released": "30 Sep 2022",
    "Runtime": "148 min",
    "Genre": "Action, Adventure, Drama",
    "Director": "Rishab Shetty",
    "Actors": "Rishab Shetty, Kishore Kumar G., Achyuth Kumar",
    "Plot": "A Kambala champion clashes with a forest officer.",
    "Language": "Kannada, Hindi",
    "Poster": "https://m.media-amazon.com/images/M/x.jpg",
    "imdbRating": "8.1",
    "imdbVotes": "118,799",
    "imdbID": "tt15327088",
    "Type": "movie",
    "Response": "True",
}


def test_detail_maps_to_title():
    t = detail_to_title(KANTARA)
    assert t["name"] == "Kantara"
    assert t["language"] == "kn"
    assert t["release_date"] == datetime(2022, 9, 30)
    assert t["runtime"] == 148
    assert t["rating"] == 8.1
    assert t["popularity"] == pytest.approx(59.4, abs=0.01)
    assert t["poster_url"].startswith("https://m.media-amazon.com/")


def test_missing_values_become_none():
    t = detail_to_title({**KANTARA, "Plot": "N/A", "Poster": "N/A", "imdbRating": "N/A", "Runtime": "N/A", "imdbVotes": "N/A"})
    assert t["overview"] is None and t["poster_url"] is None and t["rating"] is None and t["runtime"] is None
    assert t["popularity"] == 0


def test_dates_fall_back_to_year():
    assert parse_released("N/A", "2019–2023") == datetime(2019, 1, 1)
    assert parse_released(None, "N/A") is None
    assert parse_runtime("45 min") == 45


def test_genres_use_movie_or_tv_ids():
    assert genres_for(KANTARA, "MOVIE") == {28: "Action", 12: "Adventure", 18: "Drama"}
    assert genres_for({"Genre": "Action, Sci-Fi"}, "SERIES") == {10759: "Action & Adventure", 10765: "Sci-Fi & Fantasy"}


async def test_client_not_found_and_limit():
    def handler(req: httpx.Request) -> httpx.Response:
        assert req.url.params["apikey"] == "k"
        if req.url.params.get("s") == "zzz":
            return httpx.Response(200, json={"Response": "False", "Error": "Movie not found!"})
        return httpx.Response(401, json={"Response": "False", "Error": "Request limit reached!"})

    async with OmdbClient("k", transport=httpx.MockTransport(handler)) as c:
        assert await c.get({"s": "zzz"}) is None
        with pytest.raises(OmdbLimitError):
            await c.get({"s": "kantara"})
        assert c.calls == 2


async def test_dead_poster_is_detected():
    def handler(req: httpx.Request) -> httpx.Response:
        return httpx.Response(404 if "dead" in req.url.path else 200)

    async with OmdbClient("k", transport=httpx.MockTransport(handler)) as c:
        assert await c.image_ok("https://m.media-amazon.com/images/M/ok.jpg")
        assert not await c.image_ok("https://m.media-amazon.com/images/M/dead.jpg")
        assert not await c.image_ok(None)
        assert c.calls == 0  # poster checks do not use the OMDb quota
