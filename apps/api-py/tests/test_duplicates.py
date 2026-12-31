"""One title stays one row when several sources import it, and a few votes never make a title "top rated"."""

import asyncio
import os
from datetime import datetime, timedelta

import pytest
from alembic.config import Config
from sqlalchemy import select, text

from alembic import command
from app.catalog import SearchParams, home, list_genres, list_providers, search, suggest
from app.db import get_engine, session_factory, utcnow
from app.models import Availability, Genre, Provider, Title, TitleGenre, User, UserSubscription, WatchlistItem
from app.sync.service import sync_service
from app.sync.tvmaze import TvmazeSync

pytestmark = [
    pytest.mark.integration,
    pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="set TEST_DATABASE_URL to run integration tests"),
]
CFG = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
OFFERS = {"IN": {"link": "https://example.test", "flatrate": [{"provider_id": 8}]}}


class FakeTmdb:
    def __init__(self, **fields):
        self.fields = fields

    async def get(self, path, _params=None):
        if path.startswith("/find/"):
            return {"movie_results": [{"id": 27205}] if path == "/find/tt1375666" else [], "tv_results": []}
        base = {"title": "Inception", "release_date": "2010-07-15", "vote_average": 8.4, "vote_count": 36000, "popularity": 80}
        return {**base, "external_ids": {"imdb_id": "tt1375666"}, "watch/providers": {"results": OFFERS}, **self.fields}


@pytest.fixture
async def db():
    await asyncio.to_thread(command.upgrade, CFG, "head")
    async with session_factory()() as s:
        await s.execute(text('TRUNCATE "User", "Title", "Provider", "Genre", "Person" RESTART IDENTITY CASCADE'))
        s.add(Provider(tmdb_id=8, name="Netflix", priority=1))
        await s.commit()
        yield s


def omdb(name="Inception", year=2010, imdb="tt1375666", votes=2_000_000, **kw):
    return Title(
        type="MOVIE", name=name, language="en", release_date=datetime(year, 7, 16), imdb_id=imdb, votes=votes, rating=8.8, **kw
    )


async def titles(db):
    db.expire_all()
    return (await db.scalars(select(Title).order_by(Title.id))).all()


@pytest.mark.parametrize(
    ("fields", "rows"),
    [
        ({}, 1),
        ({"release_date": "2011-01-05"}, 1),  # the IMDb id decides, even when the sources disagree on the year
        ({"external_ids": {}}, 1),  # no IMDb id: name and year
        ({"external_ids": {"imdb_id": "tt9999999"}}, 2),  # another film with the same name and year
        ({"external_ids": {}, "release_date": "2019-01-01"}, 2),  # a remake
    ],
)
async def test_tmdb_adopts_the_omdb_copy(db, fields, rows):
    db.add(omdb())
    await db.commit()
    await sync_service._sync_details(FakeTmdb(**fields), 27205, "MOVIE", "IN")
    found = await titles(db)
    assert len(found) == rows
    assert found[-1].tmdb_id == 27205


async def test_joins_two_copies_and_keeps_saved_titles(db):
    keep = Title(type="MOVIE", name="Inception", language="en", release_date=datetime(2010, 7, 15), tmdb_id=27205)
    drop = omdb()
    both, one = (User(id=i, email=f"{i}@example.test", password_hash="x") for i in ("both", "one"))
    db.add_all([keep, drop, both, one])
    await db.flush()
    db.add_all(
        [
            WatchlistItem(user_id="both", title_id=keep.id, status="WATCHED"),
            WatchlistItem(user_id="both", title_id=drop.id),
            WatchlistItem(user_id="one", title_id=drop.id),
        ]
    )
    await db.commit()
    keep_id = keep.id
    await sync_service._sync_details(FakeTmdb(), 27205, "MOVIE", "IN")
    (only,) = await titles(db)
    assert (only.id, only.imdb_id, only.votes) == (keep_id, "tt1375666", 36000)
    saved = (await db.scalars(select(WatchlistItem).order_by(WatchlistItem.user_id))).all()
    assert [(w.user_id, w.title_id, w.status) for w in saved] == [("both", keep_id, "WATCHED"), ("one", keep_id, "WANT")]


async def test_titles_only_omdb_knows_move_to_tmdb(db):
    # Name and year both differ from TMDB's, and TMDB's copy was imported before we stored IMDb ids.
    db.add_all(
        [
            omdb("Inception: The IMAX Experience", 2011, poster_url="https://m.media-amazon.com/x.jpg"),
            omdb("Only on OMDb", imdb="tt5", votes=10),
            Title(type="MOVIE", name="Inception", language="en", release_date=datetime(2010, 7, 15), tmdb_id=27205),
        ]
    )
    await db.commit()
    assert await sync_service._move_to_tmdb(FakeTmdb(external_ids={}), "IN") == 1
    found = await titles(db)
    assert {(t.name, t.tmdb_id, t.imdb_id) for t in found} == {("Inception", 27205, "tt1375666"), ("Only on OMDb", None, "tt5")}


async def test_becoming_a_tmdb_title_keeps_what_tmdb_lacks(db):
    db.add(omdb(poster_url="https://m.media-amazon.com/x.jpg", overview="From OMDb"))
    await db.commit()
    assert await sync_service._move_to_tmdb(FakeTmdb(overview="From TMDB"), "IN", "incep") == 1
    (only,) = await titles(db)
    assert (only.tmdb_id, only.overview, only.poster_url) == (27205, "From TMDB", "https://m.media-amazon.com/x.jpg")


async def test_few_votes_do_not_count_as_top_rated(db):
    db.add_all(
        [
            omdb("Fan film", imdb="tt1", votes=40),
            omdb("Classic", imdb="tt2", votes=400_000),
            Title(type="SERIES", name="Show", language="en", rating=8.1, tvmaze_id=5),
            Title(type="MOVIE", name="Unrated", language="en", tmdb_id=7, votes=3),
        ]
    )
    await db.commit()
    found = await search(db, SearchParams(sort="rating"))
    assert [t["name"] for t in found["data"]] == ["Classic", "Show", "Fan film", "Unrated"]
    assert {t["name"] for t in (await home(db))["topRated"]} == {"Classic", "Show"}


async def test_migration_joins_existing_copies(db):
    await db.close()
    await get_engine().dispose()
    await asyncio.to_thread(command.downgrade, CFG, "0004")
    async with get_engine().begin() as c:
        await c.execute(
            text(
                'INSERT INTO "Title" (id, type, name, language, popularity, "releaseDate", "tmdbId", "imdbId", "tvmazeId", '
                '"detailsSynced", "createdAt", "updatedAt") VALUES '
                "(101, 'MOVIE', 'Inception', 'en', 100, '2010-07-16', NULL, 'tt1375666', NULL, true, now(), now()),"
                "(102, 'MOVIE', 'inception', 'en', 80, '2010-07-15', 27205, NULL, NULL, true, now(), now()),"
                "(103, 'MOVIE', 'Inception', 'en', 0.01, '2010-01-01', NULL, 'tt2', NULL, true, now(), now()),"
                "(104, 'MOVIE', 'Drishyam', 'hi', 50, '2015-07-31', NULL, 'tt3', NULL, true, now(), now())"
            )
        )
        await c.execute(
            text("INSERT INTO \"User\" (id, email, \"passwordHash\", \"createdAt\") VALUES ('u', 'u@example.test', 'x', now())")
        )
        await c.execute(
            text('INSERT INTO "WatchlistItem" ("userId", "titleId", "addedAt", "updatedAt") VALUES (\'u\', 101, now(), now())')
        )
    await get_engine().dispose()
    await asyncio.to_thread(command.upgrade, CFG, "head")
    async with session_factory()() as s:
        found = (await s.scalars(select(Title).order_by(Title.id))).all()
        assert [(t.id, t.imdb_id, t.votes) for t in found] == [
            (102, "tt1375666", 200_000),
            (103, "tt2", 20),
            (104, "tt3", 100_000),
        ]
        assert await s.scalar(select(WatchlistItem.title_id)) == 102


async def test_closed_services_are_not_offered(db):
    altt = Provider(name="ALTT", priority=2)
    show = Title(type="SERIES", name="Gandii Baat", language="hi")
    show.availability = [Availability(provider=altt, region="IN", offer_type="FLATRATE")]
    db.add(show)
    await db.commit()
    assert [p["name"] for p in await list_providers(db)] == ["Netflix"]
    assert (await search(db, SearchParams(q="Gandii")))["data"][0]["providers"] == []


async def test_migration_joins_renamed_services(db):
    db.add_all(
        [
            Provider(id=20, name="JioHotstar", priority=7),
            Provider(id=21, name="Disney+", priority=500, tvmaze_id=287),
            Provider(id=22, name="JioCinema", priority=500),
            Title(id=1, type="SERIES", name="Loki", language="en"),
            Title(id=2, type="SERIES", name="Andor", language="en"),
            User(id="u", email="u@example.test", password_hash="x"),
        ]
    )
    await db.flush()
    # Loki is on both entries; the person saved two of the three.
    offers = [(1, 20), (1, 21), (2, 21)]
    db.add_all(Availability(title_id=t, provider_id=p, region="IN", offer_type="FLATRATE") for t, p in offers)
    db.add_all(UserSubscription(user_id="u", provider_id=p) for p in (21, 22))
    await db.commit()
    await db.close()
    await get_engine().dispose()
    await asyncio.to_thread(command.downgrade, CFG, "0005")
    await asyncio.to_thread(command.upgrade, CFG, "head")
    async with session_factory()() as s:
        assert {p["name"] for p in await list_providers(s)} == {"Netflix", "JioHotstar"}
        rows = (await s.execute(select(Availability.title_id, Availability.provider_id).order_by(Availability.title_id))).all()
        assert [tuple(r) for r in rows] == [(1, 20), (2, 20)]
        assert (await s.scalars(select(UserSubscription.provider_id))).all() == [20]
        # The nightly import must not bring the old entry back.
        assert await TvmazeSync(session_factory(), None)._ensure_provider(s, {"id": 287, "name": "Disney+"}) == 20


async def test_joined_series_genres_belong_to_the_single_ones(db):
    genres = {28: "Action", 12: "Adventure", 10759: "Action & Adventure", 10768: "War & Politics"}
    db.add_all(Genre(id=i, name=n) for i, n in genres.items())
    film = Title(type="MOVIE", name="Film", language="en", genres=[TitleGenre(genre_id=28)])
    show = Title(type="SERIES", name="Show", language="en", genres=[TitleGenre(genre_id=10759)])
    db.add_all([film, show])
    await db.commit()
    # War is missing here, so its joined genre is still needed.
    assert [g["name"] for g in await list_genres(db)] == ["Action", "Adventure", "War & Politics"]
    assert {t["name"] for t in (await search(db, SearchParams(genre=28)))["data"]} == {"Film", "Show"}
    assert {t["name"] for t in (await search(db, SearchParams(genre=12)))["data"]} == {"Show"}


async def test_fan_films_stay_out_of_suggestions_and_fresh_arrivals(db):
    new = utcnow() - timedelta(days=3)
    poster = "https://image.tmdb.org/t/p/w342/x.jpg"
    netflix = await db.scalar(select(Provider))
    db.add_all(
        [
            Title(type="MOVIE", name="Inception", language="en", rating=8.4, poster_url=poster),
            Title(type="MOVIE", name="Inception Parody", language="en", poster_url=poster, release_date=new),
            Title(type="MOVIE", name="Inception Bare", language="en", rating=7, release_date=new),
            Title(
                type="MOVIE",
                name="Inception New",
                language="en",
                poster_url=poster,
                release_date=new,
                availability=[Availability(provider=netflix, region="IN", offer_type="FLATRATE")],
            ),
        ]
    )
    await db.commit()
    assert {t["name"] for t in await suggest(db, "inception")} == {"Inception", "Inception Bare", "Inception New"}
    assert [t["name"] for t in (await home(db))["newArrivals"]] == ["Inception New"]
    assert (await search(db, SearchParams(q="inception")))["meta"]["total"] == 4  # the full search still finds them
