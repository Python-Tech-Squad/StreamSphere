"""OMDb (IMDb data) import: movies and series found by a search.

OMDb has no "where to watch" data, so these titles come without streaming offers; it fills the gap for movies
while TMDB has no key. Titles are matched by IMDb id, and series also by name and year, so a show that TVmaze
or TMDB already imported is linked instead of copied.
"""

import asyncio
import logging
import re
from datetime import datetime
from typing import Any

import httpx
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from ..db import utcnow
from ..models import Credit, Genre, Person, Title, TitleGenre
from .clients import pool
from .tvmaze import GENRE_MAP, lang_code, same_year

log = logging.getLogger("sync")

OMDB_BASE = "https://www.omdbapi.com/"
KINDS = {"movie": "MOVIE", "series": "SERIES"}

# OMDb genre -> TMDB movie genre id and name (series use the TV list in GENRE_MAP, like TVmaze).
MOVIE_GENRES: dict[str, tuple[int, str]] = {
    "Action": (28, "Action"),
    "Adventure": (12, "Adventure"),
    "Animation": (16, "Animation"),
    "Comedy": (35, "Comedy"),
    "Crime": (80, "Crime"),
    "Documentary": (99, "Documentary"),
    "Drama": (18, "Drama"),
    "Family": (10751, "Family"),
    "Fantasy": (14, "Fantasy"),
    "History": (36, "History"),
    "Horror": (27, "Horror"),
    "Music": (10402, "Music"),
    "Musical": (10402, "Music"),
    "Mystery": (9648, "Mystery"),
    "Romance": (10749, "Romance"),
    "Sci-Fi": (878, "Science Fiction"),
    "Thriller": (53, "Thriller"),
    "War": (10752, "War"),
    "Western": (37, "Western"),
}
SERIES_ALIASES = {"Sci-Fi": "Science-Fiction", "Animation": "Anime"}


class OmdbLimitError(RuntimeError):
    """The key's daily limit is used up (or the key is not activated yet)."""


class OmdbClient:
    def __init__(self, key: str, base_url: str = OMDB_BASE, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._key = key
        self._base = base_url
        self._http = httpx.AsyncClient(timeout=15, transport=transport, headers={"accept": "application/json"})
        self.calls = 0

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_: object) -> None:
        await self._http.aclose()

    async def get(self, params: dict[str, str], attempt: int = 0) -> dict | None:
        """Returns the JSON, or None when OMDb finds nothing."""
        self.calls += 1
        res = await self._http.get(self._base, params={**params, "apikey": self._key})
        if res.status_code >= 500 and attempt < 2:
            await asyncio.sleep(1 + attempt)
            return await self.get(params, attempt + 1)
        if res.status_code == 401:
            raise OmdbLimitError(res.json().get("Error") or "OMDb key rejected")
        if res.status_code != 200:
            raise RuntimeError(f"OMDb {res.status_code}")
        body = res.json()
        if body.get("Response") == "False":
            err = body.get("Error") or ""
            if "limit" in err.lower() or "key" in err.lower():
                raise OmdbLimitError(err)
            return None
        return body

    async def image_ok(self, url: str | None) -> bool:
        """Some OMDb poster links point at images IMDb has removed; checking costs no OMDb quota."""
        if not url:
            return False
        if not url.startswith("https://m.media-amazon.com/"):
            return False  # only IMDb's image server; never let imported data make the server call other addresses
        try:
            res = await self._http.head(url, follow_redirects=True)
        except httpx.HTTPError:
            return True  # network trouble: keep the link rather than lose a good poster
        return res.status_code < 400


# ---------- mapping ----------


def _val(v: Any) -> str | None:
    return None if v in (None, "", "N/A") else str(v)


def parse_released(released: str | None, year: str | None) -> datetime | None:
    """'30 Sep 2022' -> that date; otherwise 1 January of the first year in '2022' or '2019–2023'."""
    if _val(released):
        try:
            return datetime.strptime(released, "%d %b %Y")  # type: ignore[arg-type]
        except ValueError:
            pass
    m = re.match(r"\d{4}", year or "")
    return datetime(int(m.group()), 1, 1) if m else None


def parse_runtime(value: str | None) -> int | None:
    m = re.match(r"(\d+)", _val(value) or "")
    return int(m.group(1)) if m else None


def parse_float(value: str | None) -> float | None:
    try:
        return float(_val(value) or "")
    except ValueError:
        return None


def split_list(value: str | None) -> list[str]:
    return [x.strip() for x in (_val(value) or "").split(",") if x.strip()]


def detail_to_title(d: dict) -> dict[str, Any]:
    votes = parse_float((d.get("imdbVotes") or "").replace(",", "")) or 0
    langs = split_list(d.get("Language"))
    poster = _val(d.get("Poster"))
    return {
        "name": d["Title"],
        "overview": _val(d.get("Plot")),
        "language": lang_code(langs[0]) if langs else "xx",
        "release_date": parse_released(d.get("Released"), d.get("Year")),
        "runtime": parse_runtime(d.get("Runtime")),
        "rating": parse_float(d.get("imdbRating")),
        "votes": int(votes),
        # IMDb votes put on a 0-100 scale like TVmaze's weight: 200k votes or more counts as 100.
        "popularity": round(min(votes / 2000, 100), 2),
        "poster_url": poster,
        "details_synced": True,
    }


def genres_for(d: dict, kind: str) -> dict[int, str]:
    out: dict[int, str] = {}
    for g in split_list(d.get("Genre")):
        hit = MOVIE_GENRES.get(g) if kind == "MOVIE" else GENRE_MAP.get(SERIES_ALIASES.get(g, g))
        if hit:
            out[hit[0]] = hit[1]
    return out


# ---------- import ----------


class OmdbSync:
    def __init__(self, sessions: async_sessionmaker[AsyncSession], client: OmdbClient) -> None:
        self.sessions = sessions
        self.client = client

    async def import_for_query(self, q: str, max_titles: int = 5) -> int:
        """Imports the best OMDb matches for a search. Costs one call plus one per title not already imported."""
        found = await self.client.get({"s": q})
        hits = [
            h
            for h in (found or {}).get("Search") or []
            if h.get("Type") in KINDS and _val(h.get("Poster")) and re.match(r"tt\d+$", h.get("imdbID") or "")
        ][:max_titles]
        if not hits:
            return 0
        async with self.sessions() as db:
            known = set(await db.scalars(select(Title.imdb_id).where(Title.imdb_id.in_([h["imdbID"] for h in hits]))))
        todo = [h for h in hits if h["imdbID"] not in known]

        async def one(h: dict) -> None:
            try:
                await self.sync_title(h["imdbID"])
            except OmdbLimitError:
                raise
            except Exception as e:  # noqa: BLE001
                log.warning("OMDb %s failed: %s", h["imdbID"], e)

        await pool(todo, 3, one)
        return len(todo)

    async def sync_title(self, imdb_id: str) -> None:
        d = await self.client.get({"i": imdb_id, "plot": "short"})
        if not d or d.get("Type") not in KINDS:
            return
        kind = KINDS[d["Type"]]
        data = detail_to_title(d)
        if not await self.client.image_ok(data["poster_url"]):
            return  # a dead poster usually means an obscure entry; search shows only titles with artwork
        async with self.sessions() as db:
            title = await db.scalar(select(Title).where(Title.imdb_id == imdb_id))
            if not title:
                # Same title from TMDB or TVmaze: link it and only fill what is missing.
                title = await db.scalar(
                    select(Title)
                    .where(
                        Title.imdb_id.is_(None),
                        Title.type == kind,
                        func.lower(Title.name) == data["name"].lower(),
                        # A series without a date (TVmaze lists some that way) still matches by name.
                        same_year(Title.release_date, data["release_date"])
                        | (Title.release_date.is_(None) if kind == "SERIES" else False),
                    )
                    .order_by(Title.release_date.is_(None))  # prefer the same-year copy
                    .limit(1)
                )
                if title:
                    title.imdb_id = imdb_id
                    if title.rating is None:
                        title.votes = data["votes"]
                    for k in ("overview", "runtime", "rating", "poster_url"):
                        if getattr(title, k) is None and data[k] is not None:
                            setattr(title, k, data[k])
                    await db.commit()
                    return
            if title and (title.tmdb_id or title.tvmaze_id):
                return  # richer source owns it
            title_id = await db.scalar(
                insert(Title)
                .values(imdb_id=imdb_id, type=kind, **data)
                .on_conflict_do_update(
                    index_elements=[Title.imdb_id],
                    set_={getattr(Title, k): v for k, v in data.items()} | {Title.updated_at: utcnow()},
                )
                .returning(Title.id)
            )

            genres = genres_for(d, kind)
            if genres:
                await db.execute(insert(Genre).values([{"id": i, "name": n} for i, n in genres.items()]).on_conflict_do_nothing())
            await db.execute(delete(TitleGenre).where(TitleGenre.title_id == title_id))
            if genres:
                await db.execute(
                    insert(TitleGenre).values([{"title_id": title_id, "genre_id": g} for g in genres]).on_conflict_do_nothing()
                )

            # Credits: OMDb gives names only, so people are matched by name among those without a TMDB/TVmaze id.
            await db.execute(delete(Credit).where(Credit.title_id == title_id))
            people = [(n, "CAST", i) for i, n in enumerate(split_list(d.get("Actors")))] + [
                (n, "DIRECTOR", 100) for n in split_list(d.get("Director"))
            ]
            for name, role, order in people:
                person_id = await db.scalar(
                    select(Person.id).where(Person.name == name, Person.tmdb_id.is_(None), Person.tvmaze_id.is_(None)).limit(1)
                )
                if person_id is None:
                    person = Person(name=name)
                    db.add(person)
                    await db.flush()
                    person_id = person.id
                await db.execute(
                    insert(Credit).values(title_id=title_id, person_id=person_id, role=role, order=order).on_conflict_do_nothing()
                )
            await db.commit()
