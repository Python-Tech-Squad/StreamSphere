# StreamSphere

Intelligent OTT Content Aggregation Platform — find where to watch any movie or series across Indian OTT platforms, in one place.

[![CI](https://github.com/Python-Tech-Squad/StreamSphere/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/Python-Tech-Squad/StreamSphere/actions/workflows/ci.yml)

## Stack

Next.js 16 · NestJS 11 · PostgreSQL 16 · Prisma · TMDB API — see [ADRs](docs/adr).

## Quick start

Prerequisites: Node 22 and Docker. A free [TMDB API key](https://www.themoviedb.org/settings/api) is optional: without it, the catalog is filled with streaming series from TVMaze.

```bash
npm install
cp apps/api/.env.example apps/api/.env      # set JWT_SECRET and TMDB_API_KEY
cp apps/web/.env.example apps/web/.env.local
npm run db:up                                # Postgres in Docker
npm run db:migrate
npm run sync                                 # import catalog from TMDB (~10 min)
npm run dev:api                              # http://localhost:4000/api/docs
npm run dev:web                              # http://localhost:3000
```

## Scripts

| Command             | Does                                            |
| ------------------- | ----------------------------------------------- |
| `npm test`          | Unit + integration tests                        |
| `npm run lint`      | ESLint (api + web)                              |
| `npm run typecheck` | TypeScript, both apps                           |
| `npm run bench`     | API performance benchmark (API must be running) |

## Documentation

[SRS](docs/SRS.md) · [HLD](docs/HLD.md) · [LLD](docs/LLD.md) · [API v1](docs/api/v1/README.md) · [ADRs](docs/adr) · [Contributing](CONTRIBUTING.md)

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data by JustWatch. TV data from [TVmaze](https://www.tvmaze.com) (CC BY-SA).

## License

MIT
