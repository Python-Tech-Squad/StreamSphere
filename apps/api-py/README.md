# StreamSphere API (Python · FastAPI)

REST API for the StreamSphere website: search, title pages, watchlist and watch history, sign-in
(email or Google) and the catalog sync from TMDB and TVmaze. All routes start with `/api/v1`.

## Run it

From the project root (these call `run.mjs`, which uses this folder's `.venv`):

```bash
npm run setup:api      # once: create .venv and install requirements-dev.txt
npm run db:up          # PostgreSQL in Docker
npm run db:migrate     # alembic upgrade head
npm run dev:api        # http://localhost:4000  ·  docs: http://localhost:4000/api/docs
```

Or by hand inside `apps/api-py` with the virtual env active:

```bash
python -m venv .venv && .venv\Scripts\activate     # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload --port 4000
python -m app.sync.cli            # one-off catalog sync
python -m app.make_admin you@example.com
```

Behind a proxy in production, run `uvicorn app.main:app --host 0.0.0.0 --proxy-headers` and set `APP_ENV=production`.

## Layout

```
app/
  main.py         app setup: CORS, security headers, rate limits, nightly job, routers
  config.py       settings from .env (pydantic-settings)
  db.py           async SQLAlchemy engine and sessions
  models.py       database tables (SQLAlchemy 2.0)
  security.py     bcrypt passwords, JWT tokens, login/admin guards
  firebase.py     Google sign-in token check
  catalog.py      search, title details, home feed
  errors.py       error JSON {statusCode, message, error}
  routers/        auth, catalog, me, watchlist, admin
  sync/           TMDB + TVmaze clients, full sync, live search import, CLI
alembic/          migrations (0001 = the schema the earlier Prisma migrations made)
tests/            pytest: unit tests + end-to-end tests (integration)
```

## Tests

```bash
npm test              # unit tests, no database needed
npm run test:int      # end-to-end tests; they EMPTY the database in TEST_DATABASE_URL
```

`test:int` uses `postgresql://stream:stream@localhost:5432/streamsphere_test` unless `TEST_DATABASE_URL` is set.
Create that database once: `docker compose exec postgres createdb -U stream streamsphere_test`.

## Environment

See `.env.example`. Same names as before, plus `APP_ENV` (replaces `NODE_ENV`), `SCHEDULER_ENABLED`
(turn the 03:00 job off) and `TMDB_BASE_URL`. `SYNC_PAGES` sets TMDB pages per list (default 5).
