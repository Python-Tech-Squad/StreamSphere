"""StreamSphere API (FastAPI).  Run:  uvicorn app.main:app --reload --port 4000"""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime, timedelta

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi.middleware import SlowAPIMiddleware

from .config import get_settings
from .db import get_engine
from .errors import install_error_handlers
from .ratelimit import limiter
from .routers import admin, auth, catalog, me, reviews, watchlist
from .sync.service import sync_service

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
# httpx logs every request URL at INFO, and TMDB/OMDb keys travel in the query string: keep them out of the logs.
logging.getLogger("httpx").setLevel(logging.WARNING)

CATCH_UP_DELAY = timedelta(seconds=30)
DOCS = ("/api/docs", "/api/docs-json")
# Secure HTTP headers (the same set the Helmet library adds in Node).
SECURITY_HEADERS = {
    "Content-Security-Policy": "default-src 'self';base-uri 'self';font-src 'self' https: data:;form-action 'self';"
    "frame-ancestors 'self';img-src 'self' data:;object-src 'none';script-src 'self';script-src-attr 'none';"
    "style-src 'self' https: 'unsafe-inline';upgrade-insecure-requests",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Origin-Agent-Cluster": "?1",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "X-DNS-Prefetch-Control": "off",
    "X-Download-Options": "noopen",
    "X-Frame-Options": "SAMEORIGIN",
    "X-Permitted-Cross-Domain-Policies": "none",
    "X-XSS-Protection": "0",
}


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    scheduler = AsyncIOScheduler()
    if get_settings().scheduler_enabled:
        # Nightly catalog sync at 03:00 server time.
        scheduler.add_job(sync_service.run_safely, CronTrigger(hour=3, minute=0), id="nightly-sync")
        # If the API was asleep at that time, catch up shortly after it starts (not at once, so first visitors come first).
        scheduler.add_job(sync_service.catch_up, "date", run_date=datetime.now().astimezone() + CATCH_UP_DELAY, id="catch-up")
        scheduler.start()
    yield
    if scheduler.running:
        scheduler.shutdown(wait=False)
    await get_engine().dispose()


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(
        title="StreamSphere API",
        version="1.0",
        lifespan=lifespan,
        docs_url=None if s.is_production else DOCS[0],
        openapi_url=None if s.is_production else DOCS[1],
        redoc_url=None,
    )
    install_error_handlers(app)

    app.state.limiter = limiter
    app.add_middleware(SlowAPIMiddleware)
    app.add_middleware(CORSMiddleware, allow_origins=[s.web_origin], allow_methods=["*"], allow_headers=["*"])

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        for name, value in SECURITY_HEADERS.items():
            if name == "Content-Security-Policy" and request.url.path.startswith(DOCS):
                continue  # the docs page loads its script from a CDN
            response.headers.setdefault(name, value)
        return response

    api = APIRouter(prefix="/api/v1")

    @api.get("/health", include_in_schema=False)
    async def health() -> dict:
        """For the host's health check and keep-awake pings; does not touch the database."""
        return {"status": "ok"}

    for module in (auth, catalog, me, watchlist, reviews, admin):
        api.include_router(module.router)
    app.include_router(api)
    return app


app = create_app()
