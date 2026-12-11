# High-Level Design — StreamSphere

## 1. Context

```
 Viewer ──► StreamSphere Web ──► StreamSphere API ──► PostgreSQL
                                     │
                                     └──► TMDB API (catalog + watch providers, region IN)
 Viewer ──(Watch now link)──► OTT provider app/site
```

## 2. Containers

| Container | Tech                             | Responsibility                                           | Hosting (planned)       |
| --------- | -------------------------------- | -------------------------------------------------------- | ----------------------- |
| Web       | Next.js 16, React 19, Tailwind 4 | Server-rendered pages, calls API                         | Vercel                  |
| API       | NestJS 11, Node 22               | REST `/api/v1`, auth, catalog, watchlist, scheduled sync | Render / Railway        |
| Database  | PostgreSQL 16                    | Source of truth                                          | Neon / managed Postgres |
| TMDB      | External REST                    | Metadata and availability                                | —                       |

## 3. Key flows

**Catalog sync (nightly 03:00 IST, or admin trigger):** genres → providers (IN) → discover popular titles (global + 7 Indian languages) → per-title details, credits, trailer, availability → upsert; offers no longer listed are removed; run recorded in `SyncLog`.

**Search:** Web server component → `GET /api/v1/search` → Postgres query with filters → cards with provider logos.

**Personalization:** user's subscriptions and languages filter the home feed and "only my services".

## 4. Cross-cutting

- **Security:** Helmet, CORS (single origin), validation whitelist, rate limits, JWT, DB-checked admin role.
- **Observability:** Nest logger; SyncLog table. Planned: Sentry, uptime checks.
- **Scalability path:** see ADR-0005 (OpenSearch) and ADR-0006 (queue + workers). API is stateless and can scale horizontally once sync moves to a worker.

## 5. Environments

`local` (docker compose Postgres) → `staging` (from `develop`) → `production` (from `main` tags).
