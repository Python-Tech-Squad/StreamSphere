"""Catalog sync: the nightly/admin full import and the search-time live import."""

import asyncio
import logging
import time
from collections import OrderedDict
from collections.abc import Awaitable, Callable
from datetime import timedelta
from typing import Any

from sqlalchemy import and_, delete, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import get_settings
from ..db import session_factory, utcnow
from ..models import Availability, Credit, Genre, Person, Provider, SyncLog, Title, TitleGenre, WatchlistItem
from .clients import IMG, TmdbClient, TvmazeClient, pool
from .omdb import OmdbClient, OmdbLimitError, OmdbSync
from .tvmaze import TvmazeSync, parse_date, same_year

log = logging.getLogger("sync")

OFFER_MAP = {"flatrate": "FLATRATE", "free": "FREE", "ads": "ADS", "rent": "RENT", "buy": "BUY"}
LIVE_IMPORTS_PER_MIN = 20  # each live import is about 10-16 upstream calls
CATCH_UP_AFTER = timedelta(hours=25)  # a nightly sync is overdue after this
INDIAN_LANGS = ["hi", "ta", "te", "ml", "kn", "bn", "mr"]


def _sources() -> list[str]:
    return [s.strip().lower() for s in get_settings().catalog_sources.split(",") if s.strip()]


def _tmdb() -> TmdbClient:
    s = get_settings()
    return TmdbClient(s.tmdb_api_key, s.tmdb_base_url)


async def _join_titles(db: AsyncSession, keep: Title, drop: Title) -> None:
    """Moves saved watchlist entries and outside ids from `drop` to `keep`, then deletes `drop`."""
    saved = select(WatchlistItem.user_id).where(WatchlistItem.title_id == keep.id)
    await db.execute(
        update(WatchlistItem)
        .where(WatchlistItem.title_id == drop.id, WatchlistItem.user_id.not_in(saved))
        .values(title_id=keep.id)
        .execution_options(synchronize_session=False)
    )
    ids = {k: getattr(drop, k) for k in ("imdb_id", "tvmaze_id") if getattr(keep, k) is None}
    await db.execute(delete(Title).where(Title.id == drop.id))
    for k, v in ids.items():
        setattr(keep, k, v)


class SyncService:
    def __init__(self) -> None:
        self._running = False
        self._live_cache: OrderedDict[str, float] = OrderedDict()  # query -> time of last successful import
        self._in_flight: set[str] = set()
        self._budget = {"since": 0.0, "used": 0}
        self._omdb_day = {"day": "", "calls": 0}  # OMDb counts calls per UTC day
        self._tmdb_ready: asyncio.Task | None = None

    @property
    def is_running(self) -> bool:
        return self._running

    # ---------- full sync ----------

    async def run_safely(self) -> None:
        """For the nightly job and the admin button: never raises; failures are in the sync logs."""
        try:
            await self.run()
        except Exception as e:  # noqa: BLE001
            log.error("Sync failed: %s", e)

    async def catch_up(self) -> None:
        """Runs the sync if the nightly one was missed, e.g. because free hosting had put the API to sleep at 03:00.
        Does nothing on a catalog that was never synced: the first import is started by hand."""
        async with session_factory()() as db:
            last = await db.scalar(
                select(func.max(SyncLog.finished_at)).where(SyncLog.job.like("catalog:%"), SyncLog.status == "SUCCESS")
            )
        if last and utcnow() - last > CATCH_UP_AFTER:
            log.info("Last successful sync finished %s UTC; catching up", last)
            await self.run_safely()

    async def run(self, pages: int | None = None) -> dict[str, int]:
        """Runs each source in CATALOG_SOURCES (default "tmdb,tvmaze"), each recorded as its own SyncLog row.
        TMDB is skipped with a warning when TMDB_API_KEY is not set; TVmaze needs no key."""
        if self._running:
            raise RuntimeError("Sync already running")
        self._running = True
        try:
            s = get_settings()
            pages = pages or s.sync_pages
            results: dict[str, int] = {}
            ran = failed = 0
            for src in _sources():
                if src == "tmdb" and not s.tmdb_api_key:
                    log.warning("TMDB_API_KEY is not set; skipping TMDB")
                    continue
                if src not in ("tmdb", "tvmaze"):
                    log.warning('Unknown catalog source "%s" ignored', src)
                    continue
                ran += 1
                try:
                    work = (lambda: self._run_tmdb(pages)) if src == "tmdb" else self._run_tvmaze
                    results[src] = await self._logged(f"catalog:{src}", work)
                except Exception:  # noqa: BLE001 - recorded in the sync log
                    failed += 1
            if not ran:
                raise RuntimeError("No catalog source available (set TMDB_API_KEY or include tvmaze in CATALOG_SOURCES)")
            if failed == ran:
                raise RuntimeError("All catalog sources failed; see sync logs")
            return results
        finally:
            self._running = False

    async def _logged(self, job: str, work: Callable[[], Awaitable[int]]) -> int:
        """Wraps one source run in a SyncLog row (RUNNING -> SUCCESS/FAILED)."""
        async with session_factory()() as db:
            entry = SyncLog(job=job, status="RUNNING")
            db.add(entry)
            await db.commit()
            try:
                items = await work()
            except Exception as e:
                entry.status, entry.error, entry.finished_at = "FAILED", str(e), utcnow()
                await db.commit()
                log.error("%s: %s", job, e)
                raise
            entry.status, entry.items, entry.finished_at = "SUCCESS", items, utcnow()
            await db.commit()
            log.info("%s finished: %d titles", job, items)
            return items

    async def _run_tvmaze(self) -> int:
        s = get_settings()
        async with TvmazeClient() as client:
            return await TvmazeSync(session_factory(), client).run(s.tvmaze_limit, s.tmdb_region)

    async def _run_tmdb(self, pages: int) -> int:
        region = get_settings().tmdb_region
        async with _tmdb() as tmdb:
            await self._sync_genres(tmdb)
            await self._sync_providers(tmdb, region)
            found = await self._discover(tmdb, region, pages)
            log.info("Discovered %d titles, fetching details...", len(found))
            done = 0

            async def one(t: tuple[int, str]) -> None:
                nonlocal done
                try:
                    await self._sync_details(tmdb, t[0], t[1], region)
                except Exception as e:  # noqa: BLE001 - one bad title must not stop the run
                    log.warning("Details failed for %s %s: %s", t[1], t[0], e)
                done += 1
                if done % 50 == 0:
                    log.info("%d/%d", done, len(found))

            await pool(found, 6, one)
            return done + await self._move_to_tmdb(tmdb, region)

    async def _move_to_tmdb(self, tmdb: TmdbClient, region: str, q: str | None = None, limit: int = 500) -> int:
        """Looks up titles that only OMDb gave us on TMDB by IMDb id, so each becomes (or joins) the TMDB title, which
        knows the streaming apps. The id also finds copies whose name or year differs between the two."""
        where = [Title.imdb_id.is_not(None), Title.tmdb_id.is_(None)]
        if q:
            where.append(Title.name.icontains(q, autoescape=True))
        async with session_factory()() as db:
            query = select(Title.imdb_id, Title.type).where(*where).order_by(Title.popularity.desc()).limit(limit)
            rows = (await db.execute(query)).all()
        moved = 0

        async def one(t: tuple[str, str]) -> None:
            nonlocal moved
            imdb_id, kind = t
            try:
                res = await tmdb.get(f"/find/{imdb_id}", {"external_source": "imdb_id"})
                hits = res.get("movie_results" if kind == "MOVIE" else "tv_results") or []
                if hits:
                    await self._sync_details(tmdb, hits[0]["id"], kind, region, imdb_id)
                    moved += 1
            except Exception as e:  # noqa: BLE001 - one bad title must not stop the run
                log.warning("TMDB lookup of %s failed: %s", imdb_id, e)

        await pool([tuple(r) for r in rows], 4, one)
        return moved

    # ---------- live import (search) ----------

    async def import_for_query(self, raw: str) -> None:
        """Search-time import: fetches the best matches for a query from OMDb (movies + series, when a key is set),
        TMDB (movies + series, when a key is set) and TVmaze (series), so a search can find titles the nightly sync
        never imported.
        Each query is fetched at most once per hour; failures never break the search itself."""
        q = " ".join(raw.strip().lower().split())
        if len(q) < 3:
            return
        last = self._live_cache.get(q)
        if last and time.time() - last < 3600:
            return
        # Protect upstream rate limits and API keys: few imports at once, and a budget per minute.
        now = time.time()
        if now - self._budget["since"] > 60:
            self._budget = {"since": now, "used": 0}
        if q in self._in_flight or len(self._in_flight) >= 2 or self._budget["used"] >= LIVE_IMPORTS_PER_MIN:
            return
        self._budget["used"] += 1
        self._in_flight.add(q)
        try:
            s = get_settings()
            sources = s.catalog_sources.lower()
            jobs = []
            if s.omdb_api_key:
                jobs.append(("OMDb", lambda: self._omdb_search_import(q)))
            if "tmdb" in sources and s.tmdb_api_key:
                jobs.append(("TMDB", lambda: self._tmdb_search_import(q, s.tmdb_region)))
            if "tvmaze" in sources:
                jobs.append(("TVMaze", lambda: self._tvmaze_search_import(q, s.tmdb_region)))
            ok = False
            for name, job in jobs:  # one after another, so each source sees the other's rows when matching duplicates
                try:
                    await job()
                    ok = True
                except Exception as e:  # noqa: BLE001
                    log.warning('Live import "%s" (%s): %s', q, name, e)
            if ok:
                if len(self._live_cache) >= 5000:
                    self._live_cache.popitem(last=False)
                self._live_cache[q] = time.time()
        finally:
            self._in_flight.discard(q)

    async def _omdb_search_import(self, q: str) -> None:
        s = get_settings()
        today = time.strftime("%Y-%m-%d", time.gmtime())
        if self._omdb_day["day"] != today:
            self._omdb_day = {"day": today, "calls": 0}
        if self._omdb_day["calls"] + 6 > s.omdb_daily_limit:  # a search costs at most 6 calls
            return
        async with OmdbClient(s.omdb_api_key) as client:
            try:
                await OmdbSync(session_factory(), client).import_for_query(q)
            except OmdbLimitError as e:
                self._omdb_day["calls"] = s.omdb_daily_limit  # stop until tomorrow
                log.warning("OMDb paused for today: %s", e)
            finally:
                self._omdb_day["calls"] += client.calls

    async def _tvmaze_search_import(self, q: str, region: str) -> None:
        async with TvmazeClient() as client:
            await TvmazeSync(session_factory(), client).import_for_query(q, region)

    async def _tmdb_search_import(self, q: str, region: str) -> None:
        async with _tmdb() as tmdb:
            # Genres and providers must exist before titles can link to them; load them once per process.
            if self._tmdb_ready is None:
                self._tmdb_ready = asyncio.ensure_future(self._prepare_tmdb(region))
            try:
                await asyncio.shield(self._tmdb_ready)
            except Exception:
                self._tmdb_ready = None
                raise
            res = await tmdb.get("/search/multi", {"query": q, "include_adult": "false", "region": region})
            hits = [
                (r["id"], "MOVIE" if r["media_type"] == "movie" else "SERIES")
                for r in res.get("results") or []
                if r.get("media_type") in ("movie", "tv") and r.get("poster_path")
            ][:8]

            async def one(h: tuple[int, str]) -> None:
                try:
                    await self._sync_details(tmdb, h[0], h[1], region)
                except Exception as e:  # noqa: BLE001
                    log.warning("TMDB %s %s: %s", h[1], h[0], e)

            await pool(hits, 4, one)
            await self._move_to_tmdb(tmdb, region, q, 8)

    async def _prepare_tmdb(self, region: str) -> None:
        async with _tmdb() as tmdb:
            await self._sync_genres(tmdb)
            await self._sync_providers(tmdb, region)

    # ---------- TMDB steps ----------

    async def _sync_genres(self, tmdb: TmdbClient) -> None:
        m, t = await asyncio.gather(tmdb.get("/genre/movie/list"), tmdb.get("/genre/tv/list"))
        genres = {g["id"]: g["name"] for g in [*m["genres"], *t["genres"]]}
        if not genres:
            return
        async with session_factory()() as db:
            stmt = insert(Genre).values([{"id": i, "name": n} for i, n in genres.items()])
            await db.execute(stmt.on_conflict_do_update(index_elements=[Genre.id], set_={Genre.name: stmt.excluded.name}))
            await db.commit()

    async def _sync_providers(self, tmdb: TmdbClient, region: str) -> None:
        m, t = await asyncio.gather(
            tmdb.get("/watch/providers/movie", {"watch_region": region}),
            tmdb.get("/watch/providers/tv", {"watch_region": region}),
        )
        found = {p["provider_id"]: p for p in [*m["results"], *t["results"]]}
        async with session_factory()() as db:
            for pid, p in found.items():
                data = {
                    "name": p["provider_name"],
                    "logo_url": f"{IMG}w92{p['logo_path']}" if p.get("logo_path") else None,
                    "priority": (p.get("display_priorities") or {}).get(region, p.get("display_priority", 999)),
                }
                # Adopt a provider TVmaze created earlier under the same name instead of duplicating it.
                if not await db.scalar(select(Provider.id).where(Provider.tmdb_id == pid)):
                    twin = await db.scalar(
                        select(Provider)
                        .where(Provider.tmdb_id.is_(None), func.lower(Provider.name) == data["name"].lower())
                        .limit(1)
                    )
                    if twin:
                        twin.tmdb_id = pid
                        await db.flush()
                await db.execute(
                    insert(Provider)
                    .values(tmdb_id=pid, **data)
                    .on_conflict_do_update(
                        index_elements=[Provider.tmdb_id], set_={getattr(Provider, k): v for k, v in data.items()}
                    )
                )
            await db.commit()

    async def _discover(self, tmdb: TmdbClient, region: str, pages: int) -> list[tuple[int, str]]:
        """Popular titles available in the region, plus popular titles per Indian language."""
        found: dict[tuple[int, str], None] = {}
        jobs: list[tuple[str, int, str | None]] = []
        for kind in ("movie", "tv"):
            jobs += [(kind, page, None) for page in range(1, pages + 1)]
            jobs += [(kind, page, lang) for lang in INDIAN_LANGS for page in range(1, (pages + 1) // 2 + 1)]

        async def one(job: tuple[str, int, str | None]) -> None:
            kind, page, lang = job
            params: dict[str, Any] = {
                "watch_region": region,
                "with_watch_monetization_types": "flatrate|free|ads|rent|buy",
                "sort_by": "popularity.desc",
                "page": page,
            }
            if lang:
                params["with_original_language"] = lang
            res = await tmdb.get(f"/discover/{kind}", params)
            for r in res["results"]:
                found[(r["id"], "MOVIE" if kind == "movie" else "SERIES")] = None

        await pool(jobs, 6, one)
        return list(found)

    async def _sync_details(self, tmdb: TmdbClient, tmdb_id: int, kind: str, region: str, imdb_id: str | None = None) -> None:
        d = await tmdb.get(
            f"/{'movie' if kind == 'MOVIE' else 'tv'}/{tmdb_id}",
            {"append_to_response": "credits,videos,watch/providers,external_ids"},
        )
        trailer = next(
            (
                v
                for v in (d.get("videos") or {}).get("results") or []
                if v.get("site") == "YouTube" and v.get("type") == "Trailer"
            ),
            None,
        )
        wp = ((d.get("watch/providers") or {}).get("results") or {}).get(region)
        runtime = d.get("runtime")
        if runtime is None:
            runtime = (d.get("episode_run_time") or [None])[0]
        data = {
            "name": d.get("title") or d.get("name"),
            "overview": d.get("overview") or None,
            "language": d.get("original_language") or "xx",
            "release_date": parse_date(d.get("release_date") or d.get("first_air_date")),
            "runtime": runtime,
            "rating": d.get("vote_average") if (d.get("vote_count") or 0) > 20 else None,
            "votes": d.get("vote_count") or 0,
            "popularity": d.get("popularity") or 0,
            "poster_url": f"{IMG}w342{d['poster_path']}" if d.get("poster_path") else None,
            "backdrop_url": f"{IMG}w1280{d['backdrop_path']}" if d.get("backdrop_path") else None,
            "trailer_url": f"https://www.youtube.com/watch?v={trailer['key']}" if trailer else None,
            "watch_link": (wp or {}).get("link"),
            "details_synced": True,
        }
        if imdb_id:  # the id that led here, in case TMDB's own details leave it out
            d["external_ids"] = {**(d.get("external_ids") or {}), "imdb_id": imdb_id}
        async with session_factory()() as db:
            await self._save_details(db, tmdb_id, kind, region, data, d, wp)
            await db.commit()

    async def _save_details(
        self, db: AsyncSession, tmdb_id: int, kind: str, region: str, data: dict, d: dict, wp: dict | None
    ) -> None:
        # The same title from OMDb or TVmaze: matched by IMDb id, or by name and year unless the IMDb ids differ.
        # It becomes this title instead of a second copy; when both were imported already, they are joined.
        imdb_id = (d.get("external_ids") or {}).get("imdb_id") or None
        known = await db.scalar(select(Title).where(Title.tmdb_id == tmdb_id, Title.type == kind))
        same_name = and_(func.lower(Title.name) == data["name"].lower(), same_year(Title.release_date, data["release_date"]))
        if imdb_id:
            same_name = and_(same_name, Title.imdb_id.is_(None))
        twin = await db.scalar(
            select(Title)
            .where(
                Title.tmdb_id.is_(None), Title.type == kind, or_(Title.imdb_id == imdb_id, same_name) if imdb_id else same_name
            )
            .order_by(Title.imdb_id.is_(None))
            .limit(1)
        )
        if twin and known:
            await _join_titles(db, known, twin)
        elif twin:
            twin.tmdb_id = tmdb_id
        await db.flush()
        if imdb_id and not await db.scalar(select(Title.id).where(Title.imdb_id == imdb_id)):
            data = {**data, "imdb_id": imdb_id}
        title_id = await db.scalar(
            insert(Title)
            .values(tmdb_id=tmdb_id, type=kind, **data)
            .on_conflict_do_update(
                index_elements=[Title.tmdb_id, Title.type],
                # TMDB wins, but where it has nothing, what another source gave stays.
                set_={
                    getattr(Title, k): v
                    for k, v in data.items()
                    if v is not None or k not in ("poster_url", "overview", "runtime")
                }
                | {Title.updated_at: utcnow()},
            )
            .returning(Title.id)
        )

        # Genres
        genres = {g["id"]: g["name"] for g in d.get("genres") or []}
        await db.execute(delete(TitleGenre).where(TitleGenre.title_id == title_id))
        if genres:
            await db.execute(insert(Genre).values([{"id": i, "name": n} for i, n in genres.items()]).on_conflict_do_nothing())
            await db.execute(
                insert(TitleGenre).values([{"title_id": title_id, "genre_id": g} for g in genres]).on_conflict_do_nothing()
            )

        # Credits: top cast + directors/creators
        credits = d.get("credits") or {}
        people = (
            [(c, "CAST", c.get("character"), c.get("order")) for c in (credits.get("cast") or [])[:12]]
            + [(c, "DIRECTOR", None, 100) for c in credits.get("crew") or [] if c.get("job") == "Director"]
            + [(c, "CREATOR", None, 100) for c in d.get("created_by") or []]
        )
        await db.execute(delete(Credit).where(Credit.title_id == title_id))
        for p, role, character, order in people:
            profile = f"{IMG}w185{p['profile_path']}" if p.get("profile_path") else None
            person_id = await db.scalar(
                insert(Person)
                .values(tmdb_id=p["id"], name=p["name"], profile_url=profile)
                .on_conflict_do_update(
                    index_elements=[Person.tmdb_id], set_={Person.name: p["name"], Person.profile_url: profile}
                )
                .returning(Person.id)
            )
            await db.execute(
                insert(Credit)
                .values(title_id=title_id, person_id=person_id, role=role, character=character, order=order)
                .on_conflict_do_nothing()
            )

        # Availability: keep firstSeen for offers we already knew, drop offers no longer listed.
        now = utcnow()
        keep: list[int] = []
        for key, offer in OFFER_MAP.items():
            for p in (wp or {}).get(key) or []:
                provider_id = await db.scalar(select(Provider.id).where(Provider.tmdb_id == p["provider_id"]))
                if not provider_id:
                    continue
                keep.append(
                    await db.scalar(
                        insert(Availability)
                        .values(title_id=title_id, provider_id=provider_id, region=region, offer_type=offer, last_seen=now)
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
                )
        await db.execute(
            delete(Availability).where(
                Availability.title_id == title_id, Availability.region == region, Availability.id.not_in(keep)
            )
        )


sync_service = SyncService()
