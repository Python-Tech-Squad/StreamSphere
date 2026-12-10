# Low-Level Design — StreamSphere

## 1. Repository layout

```
apps/api/
  prisma/schema.prisma          data model
  src/main.ts                   bootstrap: helmet, CORS, validation, swagger (non-prod)
  src/common/                   PrismaService, JWT/Optional/Admin guards, @CurrentUser
  src/auth/                     register, login (bcrypt + JWT)
  src/users/                    /me, preferences, subscriptions
  src/catalog/                  providers, genres, search, title detail, home feed
  src/watchlist/                CRUD on WatchlistItem
  src/sync/                     TmdbClient, TvmazeSync, SyncService (cron), admin endpoints, CLI
  test/                         integration tests (Supertest + real Postgres)
apps/web/
  app/                          routes: /, /search, /title/[id], /watchlist (planned: /login, /register, /onboarding, /admin)
  components/                   TitleCard, Row, Grid, Header, WatchlistButton…
  lib/api.ts                    server-side fetch (forwards token cookie)
  lib/client.ts                 client-side fetch + token cookie helpers
```

## 2. Data model

```
User 1─1 UserPreference          User 1─* UserSubscription *─1 Provider
User 1─* WatchlistItem *─1 Title Title *─* Genre      (TitleGenre)
Title *─* Person (Credit)        Title 1─* Availability *─1 Provider
SyncLog (standalone)
```

Key constraints: `Title @@unique(tmdbId, type)`, `Availability @@unique(titleId, providerId, region, offerType)`, composite PKs on join tables, cascade deletes from User and Title.

## 3. Module design

| Module  | Class              | Responsibility                                                                      |
| ------- | ------------------ | ----------------------------------------------------------------------------------- |
| common  | `JwtGuard`         | Verifies Bearer token, sets `req.user`                                              |
| common  | `OptionalJwtGuard` | Same, never rejects (public routes with personalization)                            |
| common  | `AdminGuard`       | Loads user role from DB; 403 unless ADMIN                                           |
| auth    | `AuthService`      | `register`, `login`, `issue` (JWT 7 d)                                              |
| catalog | `CatalogService`   | `search(params, userId?)`, `title(id, userId?)`, `home(userId?)`, `toCard()` mapper |
| sync    | `TmdbClient`       | GET with api key or bearer, retry with backoff on 429/5xx                           |
| sync    | `SyncService`      | `run(pages)`: genres → providers → discover → `syncDetails` (pool of 6)             |

## 4. Sequence: add to watchlist

```
Web WatchlistButton → POST /api/v1/watchlist {titleId} (Bearer)
  JwtGuard verify → WatchlistController.add
    title exists? else 404
    upsert WatchlistItem(userId,titleId,status=WANT) → 201
```

## 5. Error handling

Nest exceptions → `{ statusCode, message, error }`. Validation errors 400; unknown IDs 404; auth 401/403; rate limit 429. Web `apiGet` returns `null` on 401/404.

## 6. Configuration

| Variable              | App | Notes                                         |
| --------------------- | --- | --------------------------------------------- |
| `DATABASE_URL`        | api | Postgres connection                           |
| `JWT_SECRET`          | api | Required, ≥32 chars                           |
| `TMDB_API_KEY`        | api | v3 key or v4 token                            |
| `CATALOG_SOURCES`     | api | Comma list of `tmdb`, `tvmaze` (default both) |
| `TVMAZE_LIMIT`        | api | Max TVMaze series per sync (default 300)      |
| `TMDB_REGION`         | api | Default `IN`                                  |
| `SYNC_PAGES`          | api | Discover pages per list (default 5)           |
| `WEB_ORIGIN`          | api | CORS origin                                   |
| `NEXT_PUBLIC_API_URL` | web | API base URL                                  |
