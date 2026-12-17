# StreamSphere

Intelligent OTT Content Aggregation Platform — find where to watch any movie or series across Indian OTT platforms, in one place.

[![CI](https://github.com/Python-Tech-Squad/StreamSphere/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/Python-Tech-Squad/StreamSphere/actions/workflows/ci.yml)

## Stack

Next.js 16 (TypeScript) · Python FastAPI · PostgreSQL 16 · SQLAlchemy 2.0 · Alembic · TMDB + TVmaze — see [ADRs](docs/adr).

## Quick start

Prerequisites: Node 22, Python 3.10+ and Docker. A free [TMDB API key](https://www.themoviedb.org/settings/api) is optional: without it, the catalog is filled with streaming series from TVMaze.

```bash
npm install                                  # website packages
npm run setup:api                            # Python virtual env + API packages
cp apps/api-py/.env.example apps/api-py/.env # set JWT_SECRET (and TMDB_API_KEY)
cp apps/web/.env.example apps/web/.env.local
npm run db:up                                # Postgres in Docker
npm run db:migrate                           # Alembic migrations
npm run sync                                 # import the catalog
npm run dev:api                              # http://localhost:4000/api/docs
npm run dev:web                              # http://localhost:3000
```

## Scripts

| Command                              | Does                                               |
| ------------------------------------ | -------------------------------------------------- |
| `npm test`                           | API unit tests (pytest)                            |
| `npm run test:int`                   | API end-to-end tests on the `streamsphere_test` DB |
| `npm run lint`                       | ESLint (web) + Ruff (API)                          |
| `npm run typecheck`                  | TypeScript (web)                                   |
| `npm run make-admin -- you@mail.com` | Give an account the ADMIN role                     |
| `npm run bench`                      | API performance benchmark (API must be running)    |

Details for the API: [apps/api-py/README.md](apps/api-py/README.md).

## Documentation

[SRS](docs/SRS.md) · [HLD](docs/HLD.md) · [LLD](docs/LLD.md) · [API v1](docs/api/v1/README.md) · [ADRs](docs/adr) · [Contributing](CONTRIBUTING.md)

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data by JustWatch. TV data from [TVmaze](https://www.tvmaze.com) (CC BY-SA).

## License

MIT
