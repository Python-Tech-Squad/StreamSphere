# StreamSphere API (v1)

Base URL: `/api/v1`. All bodies are JSON. Swagger UI: `/api/docs`.

**Auth:** `Authorization: Bearer <token>` (JWT, 7-day expiry).
**Pagination:** `?page=1&limit=20` → `{ data, meta: { page, limit, total } }`.
**Errors:** `{ statusCode, message, error }`.

## Data model

```
User 1─1 UserPreference          User 1─* UserSubscription *─1 Provider
User 1─* WatchlistItem *─1 Title Title *─* Genre (TitleGenre)
Title *─* Person (Credit)        Title 1─* Availability *─1 Provider
```

Full schema: `apps/api/prisma/schema.prisma`.

## Endpoints

| Method | Path                | Auth  | Description                                                           |
| ------ | ------------------- | ----- | --------------------------------------------------------------------- |
| POST   | /auth/register      | –     | `{email,password,name?}` → `{token,user}`                             |
| POST   | /auth/login         | –     | `{email,password}` → `{token,user}`                                   |
| GET    | /me                 | ✓     | Profile + preferences + subscriptions                                 |
| PATCH  | /me/preferences     | ✓     | `{languages[],genreIds[]}`                                            |
| PUT    | /me/subscriptions   | ✓     | `{providerIds[]}`                                                     |
| GET    | /providers          | –     | All providers                                                         |
| GET    | /genres             | –     | All genres                                                            |
| GET    | /search             | opt   | `q, providers, lang, genre, year, type, mine, sort, page, limit`      |
| GET    | /titles/:id         | opt   | Detail incl. genres, cast, availability, `inWatchlist`                |
| GET    | /feed/home          | opt   | `{trending, newArrivals, onMyServices}` rows                          |
| GET    | /watchlist          | ✓     | `?status=`                                                            |
| POST   | /watchlist          | ✓     | `{titleId}`                                                           |
| PATCH  | /watchlist/:titleId | ✓     | `{status}`                                                            |
| DELETE | /watchlist/:titleId | ✓     | Remove                                                                |
| DELETE | /me                 | ✓     | Delete the account and all its data                                   |
| GET    | /reviews            | opt   | `{users, count, average, ratings, mine, reviews[]}`; first names only |
| PUT    | /reviews            | ✓     | `{rating 1-5, text}`; one per user                                    |
| DELETE | /reviews/:id        | ✓     | Own review; admins can remove any                                     |
| POST   | /admin/sync         | admin | Run catalog sync now                                                  |
| GET    | /admin/sync-logs    | admin | Recent sync runs                                                      |

## Communication

- Web → API: REST over HTTPS (fetch from Next.js server and client components).
- API → TMDB: REST, throttled, run by the sync job (nightly cron at 03:00 + admin trigger).
- API → Postgres: Prisma.
