"""TVmaze import: India-relevant streaming series, their cast, genres and streaming service."""

import html
import logging
import re
from datetime import datetime
from typing import Any
from urllib.parse import quote

from sqlalchemy import delete, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from ..db import utcnow
from ..models import Availability, Credit, Genre, Person, Provider, Title, TitleGenre
from .clients import TvmazeClient, pool

log = logging.getLogger("sync")

# ---------- pure mapping helpers (unit-tested) ----------

LANG = {
    "English": "en", "Hindi": "hi", "Tamil": "ta", "Telugu": "te", "Malayalam": "ml", "Kannada": "kn",
    "Bengali": "bn", "Marathi": "mr", "Korean": "ko", "Japanese": "ja", "Spanish": "es", "French": "fr",
    "German": "de", "Turkish": "tr", "Punjabi": "pa", "Gujarati": "gu",
}  # fmt: skip
INDIAN = {"hi", "ta", "te", "ml", "kn", "bn", "mr", "pa", "gu"}

# TVmaze genre -> TMDB genre id and name, so both sources share one genre list.
GENRE_MAP: dict[str, tuple[int, str]] = {
    "Action": (10759, "Action & Adventure"),
    "Adventure": (10759, "Action & Adventure"),
    "Anime": (16, "Animation"),
    "Children": (10762, "Kids"),
    "Comedy": (35, "Comedy"),
    "Crime": (80, "Crime"),
    "Drama": (18, "Drama"),
    "Family": (10751, "Family"),
    "Fantasy": (10765, "Sci-Fi & Fantasy"),
    "Science-Fiction": (10765, "Sci-Fi & Fantasy"),
    "Supernatural": (10765, "Sci-Fi & Fantasy"),
    "History": (36, "History"),
    "Horror": (27, "Horror"),
    "Music": (10402, "Music"),
    "Mystery": (9648, "Mystery"),
    "Romance": (10749, "Romance"),
    "Thriller": (53, "Thriller"),
    "War": (10768, "War & Politics"),
    "Western": (37, "Western"),
}

# TVmaze web-channel names that differ from TMDB provider names.
PROVIDER_ALIASES = {
    "Prime Video": ["Amazon Prime Video"],
    "Disney+ Hotstar": ["JioHotstar", "Hotstar"],
    "Hotstar": ["JioHotstar", "Disney+ Hotstar"],
    "JioHotstar": ["Disney+ Hotstar", "Hotstar"],
    "ZEE5": ["Zee5"],
    "SonyLIV": ["Sony Liv"],
}

# Web channels that are part of another service in India, in lower case. Migration 0006 joined the entries made earlier.
PART_OF = {
    "disney+": "jiohotstar",
    "disney+ hotstar": "jiohotstar",
    "hotstar": "jiohotstar",
    "jiocinema": "jiohotstar",
    "sonyliv": "sony liv",
}


def lang_code(name: str | None) -> str:
    return (LANG.get(name) or name[:2].lower()) if name else "xx"


def strip_html(text: str | None) -> str | None:
    if not text:
        return None
    out = re.sub(r"<[^>]+>", "", text)
    out = html.unescape(out).replace("\xa0", " ")
    out = re.sub(r"\s+", " ", out).strip()
    return out or None


def is_india_ott(s: dict) -> bool:
    """In scope: streams on a web channel that is global or Indian, and has a poster."""
    wc = s.get("webChannel")
    code = ((wc or {}).get("country") or {}).get("code")
    return bool(wc) and (not code or code == "IN") and bool(s.get("image")) and s.get("status") != "In Development"


def score(s: dict) -> float:
    """Ranking: TVmaze `weight` (0-100) with a boost for Indian-language shows."""
    return (s.get("weight") or 0) + (25 if lang_code(s.get("language")) in INDIAN else 0)


def parse_date(value: str | None) -> datetime | None:
    try:
        return datetime.strptime(value[:10], "%Y-%m-%d") if value else None
    except ValueError:
        return None


def show_to_title(s: dict) -> dict[str, Any]:
    images = (s.get("_embedded") or {}).get("images") or []
    bg = next((i for i in images if i.get("type") == "background" and i.get("main")), None) or next(
        (i for i in images if i.get("type") == "background"), None
    )
    site = s.get("officialSite")
    image = s.get("image") or {}
    runtime = s.get("averageRuntime")
    return {
        "name": s["name"],
        "overview": strip_html(s.get("summary")),
        "language": lang_code(s.get("language")),
        "release_date": parse_date(s.get("premiered")),
        "runtime": runtime if runtime is not None else s.get("runtime"),
        "rating": (s.get("rating") or {}).get("average"),
        "popularity": s.get("weight") or 0,
        "poster_url": image.get("medium") or image.get("original"),
        "backdrop_url": (((bg or {}).get("resolutions") or {}).get("original") or {}).get("url"),
        "watch_link": site if isinstance(site, str) and re.match(r"^https?://", site) else None,
        "details_synced": True,
    }


def same_year(column, date: datetime | None):
    """Matches titles premiering in the same year. Without a year, only one that also has none
    (avoids merging a remake into the original)."""
    if not date:
        return column.is_(None)
    return (column >= datetime(date.year, 1, 1)) & (column < datetime(date.year + 1, 1, 1))


# ---------- import ----------


class TvmazeSync:
    def __init__(self, sessions: async_sessionmaker[AsyncSession], client: TvmazeClient) -> None:
        self.sessions = sessions
        self.client = client
        self.providers: dict[int, int] = {}  # TVmaze web channel id -> Provider.id

    async def run(self, limit: int, region: str) -> int:
        """Imports up to `limit` India-relevant streaming series. Returns how many shows were processed."""
        index: list[dict] = []
        page = 0
        while True:
            batch = await self.client.get(f"/shows?page={page}")
            if not batch:
                break
            index.extend(s for s in batch if is_india_ott(s))
            page += 1
        picked = sorted(index, key=score, reverse=True)[:limit]
        log.info("TVMaze: %d streaming shows in scope, importing top %d", len(index), len(picked))
        done = 0

        async def one(s: dict) -> None:
            nonlocal done
            try:
                await self.sync_show(s["id"], region)
            except Exception as e:  # noqa: BLE001 - one bad show must not stop the run
                log.warning("TVMaze show %s failed: %s", s["id"], e)
            done += 1
            if done % 50 == 0:
                log.info("TVMaze %d/%d", done, len(picked))

        await pool(picked, 2, one)
        return done

    async def import_for_query(self, q: str, region: str, max_shows: int = 6) -> int:
        """Imports the best TVmaze matches for a search. Returns how many shows were imported."""
        hits = await self.client.get(f"/search/shows?q={quote(q)}") or []
        shows = [
            h["show"] for h in hits if h.get("show") and h["show"].get("image") and h["show"].get("status") != "In Development"
        ]
        shows = shows[:max_shows]

        async def one(s: dict) -> None:
            try:
                await self.sync_show(s["id"], region)
            except Exception as e:  # noqa: BLE001
                log.warning("TVMaze show %s failed: %s", s["id"], e)

        await pool(shows, 2, one)
        return len(shows)

    async def sync_show(self, tvmaze_id: int, region: str) -> None:
        s = await self.client.get(f"/shows/{tvmaze_id}?embed[]=cast&embed[]=images")
        if not s:
            return
        data = show_to_title(s)
        async with self.sessions() as db:
            # Link to an existing TMDB copy of the same series instead of duplicating it; TMDB data stays authoritative.
            existing = await db.scalar(select(Title).where(Title.tvmaze_id == tvmaze_id))
            if existing and existing.tmdb_id:
                return
            if not existing:
                twin = await db.scalar(
                    select(Title)
                    .where(
                        Title.tvmaze_id.is_(None),
                        Title.type == "SERIES",
                        func.lower(Title.name) == data["name"].lower(),
                        same_year(Title.release_date, data["release_date"]),
                    )
                    .limit(1)
                )
                if twin:
                    twin.tvmaze_id = tvmaze_id
                    await db.commit()
                    return

            title_id = await db.scalar(
                insert(Title)
                .values(tvmaze_id=tvmaze_id, type="SERIES", **data)
                .on_conflict_do_update(
                    index_elements=[Title.tvmaze_id],
                    set_={getattr(Title, k): v for k, v in data.items()} | {Title.updated_at: utcnow()},
                )
                .returning(Title.id)
            )

            # Genres
            genres = dict(GENRE_MAP[g] for g in s.get("genres") or [] if g in GENRE_MAP)
            if genres:
                await db.execute(insert(Genre).values([{"id": i, "name": n} for i, n in genres.items()]).on_conflict_do_nothing())
            await db.execute(delete(TitleGenre).where(TitleGenre.title_id == title_id))
            if genres:
                await db.execute(
                    insert(TitleGenre).values([{"title_id": title_id, "genre_id": g} for g in genres]).on_conflict_do_nothing()
                )

            # Cast (top 12)
            await db.execute(delete(Credit).where(Credit.title_id == title_id))
            for order, c in enumerate(((s.get("_embedded") or {}).get("cast") or [])[:12]):
                p = c["person"]
                profile = (p.get("image") or {}).get("medium")
                person_id = await db.scalar(
                    insert(Person)
                    .values(tvmaze_id=p["id"], name=p["name"], profile_url=profile)
                    .on_conflict_do_update(
                        index_elements=[Person.tvmaze_id], set_={Person.name: p["name"], Person.profile_url: profile}
                    )
                    .returning(Person.id)
                )
                await db.execute(
                    insert(Credit)
                    .values(
                        title_id=title_id,
                        person_id=person_id,
                        role="CAST",
                        character=(c.get("character") or {}).get("name"),
                        order=order,
                    )  # fmt: skip
                    .on_conflict_do_nothing()
                )

            # Availability: the show's streaming service (subscription). Broadcast-only shows have none.
            wc = s.get("webChannel")
            if wc:
                provider_id = await self._ensure_provider(db, wc)
                now = utcnow()
                avail_id = await db.scalar(
                    insert(Availability)
                    .values(title_id=title_id, provider_id=provider_id, region=region, offer_type="FLATRATE", last_seen=now)
                    .on_conflict_do_update(
                        index_elements=[
                            Availability.title_id,
                            Availability.provider_id,
                            Availability.region,
                            Availability.offer_type,
                        ],
                        set_={Availability.last_seen: now},
                    )
                    .returning(Availability.id)
                )
                await db.execute(
                    delete(Availability).where(
                        Availability.title_id == title_id, Availability.region == region, Availability.id != avail_id
                    )
                )
            await db.commit()

    async def _ensure_provider(self, db: AsyncSession, wc: dict) -> int:
        """Finds the Provider for a TVmaze web channel by id, then by (aliased) name, else creates it."""
        if wc["id"] in self.providers:
            return self.providers[wc["id"]]
        p = None
        if service := PART_OF.get(wc["name"].strip().lower()):
            same = select(Provider).where(func.lower(func.trim(Provider.name)) == service)
            p = await db.scalar(same.order_by(Provider.priority, Provider.id).limit(1))
        if not p:
            p = await db.scalar(select(Provider).where(Provider.tvmaze_id == wc["id"]))
        if not p:
            names = [n.lower() for n in [wc["name"], *PROVIDER_ALIASES.get(wc["name"], [])]]
            match = await db.scalar(
                select(Provider)
                .where(Provider.tvmaze_id.is_(None), or_(*(func.lower(Provider.name) == n for n in names)))
                .limit(1)
            )
            try:
                async with db.begin_nested():  # savepoint: a clash below must not undo the rest of the show
                    if match:
                        match.tvmaze_id = wc["id"]
                        p = match
                    else:
                        p = Provider(tvmaze_id=wc["id"], name=wc["name"], priority=500)
                        db.add(p)
            except IntegrityError:
                # A concurrent import created or linked it first (unique tvmazeId): use that row.
                p = await db.scalar(select(Provider).where(Provider.tvmaze_id == wc["id"]))
                if not p:
                    raise
        self.providers[wc["id"]] = p.id
        return p.id
