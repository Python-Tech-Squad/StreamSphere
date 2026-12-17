"""HTTP clients for TMDB and TVmaze, plus a small helper to run tasks with limited concurrency."""

import asyncio
from collections.abc import Awaitable, Callable, Iterable
from typing import Any, TypeVar

import httpx

IMG = "https://image.tmdb.org/t/p/"
TVMAZE_BASE = "https://api.tvmaze.com"
T = TypeVar("T")


async def pool(items: Iterable[T], size: int, fn: Callable[[T], Awaitable[Any]]) -> None:
    """Runs fn over items with at most `size` running at the same time."""
    items = list(items)
    it = iter(items)

    async def worker() -> None:
        for item in it:  # the shared iterator hands each item to exactly one worker
            await fn(item)

    await asyncio.gather(*(worker() for _ in range(min(size, len(items)))))


class _Client:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._http = httpx.AsyncClient(timeout=20, transport=transport, headers={"accept": "application/json"})

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_: object) -> None:
        await self._http.aclose()


class TmdbClient(_Client):
    """Minimal TMDB v3 client. Accepts either a v3 API key or a v4 read-access token."""

    def __init__(self, key: str, base_url: str = "https://api.tmdb.org/3", transport: httpx.AsyncBaseTransport | None = None):
        if not key:
            raise ValueError("TMDB_API_KEY is not set")
        super().__init__(transport)
        self._key = key
        self._base = base_url.rstrip("/")

    async def get(self, path: str, params: dict[str, Any] | None = None, attempt: int = 0) -> Any:
        bearer = len(self._key) > 40  # v4 tokens are long; v3 keys are 32 characters
        query = {k: str(v) for k, v in (params or {}).items()}
        headers = {}
        if bearer:
            headers["Authorization"] = f"Bearer {self._key}"
        else:
            query["api_key"] = self._key
        res = await self._http.get(f"{self._base}{path}", params=query, headers=headers)
        if (res.status_code == 429 or res.status_code >= 500) and attempt < 4:
            await asyncio.sleep(2**attempt)  # back off: 1 s, 2 s, 4 s, 8 s
            return await self.get(path, params, attempt + 1)
        if res.status_code != 200:
            raise RuntimeError(f"TMDB {res.status_code} {path}")
        return res.json()


class TvmazeClient(_Client):
    """Minimal TVmaze client (no key). Its limit is about 20 calls per 10 s, so 429s are retried with backoff.
    Returns None on 404."""

    def __init__(self, base_url: str = TVMAZE_BASE, transport: httpx.AsyncBaseTransport | None = None):
        super().__init__(transport)
        self._base = base_url.rstrip("/")

    async def get(self, path: str, attempt: int = 0) -> Any:
        res = await self._http.get(f"{self._base}{path}")
        if res.status_code == 404:
            return None
        if (res.status_code == 429 or res.status_code >= 500) and attempt < 5:
            await asyncio.sleep(1.5 * 2**attempt)
            return await self.get(path, attempt + 1)
        if res.status_code != 200:
            raise RuntimeError(f"TVMaze {res.status_code} {path}")
        return res.json()
