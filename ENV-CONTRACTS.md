# ENV-CONTRACTS — StreamSphere

> **Update 2026-12-17:** the API now runs from `apps/api-py` (Python, FastAPI); see ADR-0010. Variable names are unchanged
> and are read by `apps/api-py/app/config.py` from `apps/api-py/.env`. New: `APP_ENV` (replaces `NODE_ENV`; `production` hides the
> API docs), `SCHEDULER_ENABLED` (default `true`), `TMDB_BASE_URL`. `TEST_DATABASE_URL` has **no** fallback any more: integration
> tests are skipped unless it is set. File and line references below point to the earlier NestJS code in `apps/api`.

> Environment variable contract for this repository, derived from a read-only inspection of branch `feature/1-project-foundation` (2026-12-10).
> No secret values appear in this document. All examples are placeholders.
> **Verified** = confirmed in repository files (path:line given). **Unverified / Unknown** = no repository evidence; requires verification.

---

## 1. Project Overview

| Part       | Path                                 | Runtime                        | Reads env via                                                       |
| ---------- | ------------------------------------ | ------------------------------ | ------------------------------------------------------------------- |
| API        | `apps/api`                           | NestJS 11 on Node ≥ 22         | `process.env` + `dotenv/config`; Prisma reads `DATABASE_URL` itself |
| Web        | `apps/web`                           | Next.js 16                     | `process.env.NEXT_PUBLIC_*` (inlined by Next.js at build time)      |
| Benchmarks | `bench/run.mjs`                      | Node script                    | `process.env`                                                       |
| Local DB   | `docker-compose.yml`                 | `postgres:16-alpine` container | container `environment:` block                                      |
| CI/CD      | `.github/workflows/ci.yml`, `cd.yml` | GitHub Actions                 | `env:` blocks and `secrets.*`                                       |

There are **no Dockerfiles for the API or web app**, no serverless/IaC configuration, and no Vercel/Render configuration files in the repository.

## 2. Environment Configuration Architecture

- **API:** `import 'dotenv/config'` loads `.env` from the **current working directory** at:
  `apps/api/src/main.ts:1`, `apps/api/src/sync/cli.ts:2`, `apps/api/test/global-setup.ts:2`, `apps/api/prisma/make-admin.ts:2`.
  The npm workspace scripts run with cwd `apps/api`, so the file used is `apps/api/.env`. Prisma CLI commands (`prisma migrate`, `prisma generate`) also load `.env` on their own.
  There is **no central config module or schema**; each consumer reads `process.env` directly.
- **Web:** Next.js loads `apps/web/.env*` files itself (e.g. `.env.local`). `NEXT_PUBLIC_API_URL` is read in `apps/web/lib/api.ts:5` (server-only module) and `apps/web/lib/client.ts:2` (`'use client'` module). Because of the `NEXT_PUBLIC_` prefix, Next.js inlines the value into the build output: **changing it requires a rebuild**.
- **Example files (tracked):** `apps/api/.env.example` (8 vars), `apps/web/.env.example` (8 vars).
- **Real env files:** `apps/api/.env` exists locally and is **git-ignored** (`.gitignore:4` and `:162`, pattern `.env`); `apps/web/.env.local` is ignored by `.gitignore:5`. Neither is tracked, and no `.env` file appears anywhere in git history (checked with `git log --all --name-only`).

## 3. Complete Environment Variable Registry

### 3.1 Application variables (API / web)

| Variable                                                                                                                                        | Purpose                                                               | Req./Opt.                                                                         | Environments       | Type                   | Code default                                                         | Used in                                                                                                                          | Failure impact                                                                                                                                                                                                                                                                       | Sensitive                                                                                                                                                                | Validation                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------ | ---------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `DATABASE_URL`                                                                                                                                  | PostgreSQL connection string for Prisma                               | **Required**                                                                      | all                | URL (`postgresql://…`) | none                                                                 | `apps/api/prisma/schema.prisma:7`; overwritten in tests at `apps/api/test/global-setup.ts:6`, `apps/api/test/api.int-spec.ts:16` | Prisma fails to connect → API startup fails (`PrismaService.onModuleInit` at `apps/api/src/common/prisma.module.ts`), migrations/sync/tests fail                                                                                                                                     | **Yes** (contains DB password)                                                                                                                                           | Prisma validates the URL format at connect time; no app-level validation       |
| `JWT_SECRET`                                                                                                                                    | HMAC key for signing/verifying JWTs                                   | **Required**                                                                      | all                | String, ≥ 32 chars     | none at runtime (test/tooling fallbacks only, see §14)               | `apps/api/src/auth/auth.module.ts:12`                                                                                            | API **refuses to start**: throws `JWT_SECRET must be set (32+ chars)` (`auth.module.ts:13`)                                                                                                                                                                                          | **Yes**                                                                                                                                                                  | Presence + length ≥ 32 (`auth.module.ts:13`); no entropy check                 |
| `TMDB_API_KEY`                                                                                                                                  | TMDB credential (v3 API key, or v4 read token if length > 40)         | Optional; **required for the TMDB source**                                        | dev, staging, prod | String                 | `''` passed to client (`sync.service.ts:88`)                         | `apps/api/src/sync/sync.service.ts:43`, `:88`; interpreted in `apps/api/src/sync/tmdb.client.ts:7-15`                            | Missing: TMDB source is skipped with a warning log (`sync.service.ts:43-45`); with `tvmaze` in `CATALOG_SOURCES` the catalog still fills with TV series only, otherwise the sync fails with "No catalog source available". Invalid: TMDB returns 401 → `catalog:tmdb` SyncLog FAILED | **Yes**                                                                                                                                                                  | Presence check (`sync.service.ts:43`) and non-empty check (`tmdb.client.ts:7`) |
| `TMDB_REGION`                                                                                                                                   | Region for availability (ISO 3166-1), used by both sources            | Optional                                                                          | all                | String (2-letter)      | `'IN'`                                                               | `apps/api/src/sync/sync.service.ts:89`, `apps/api/src/sync/tvmaze.ts:134`                                                        | Invalid code → TMDB returns no providers/availability; TVMaze rows are stored under that region code                                                                                                                                                                                 | No                                                                                                                                                                       | None                                                                           |
| `SYNC_PAGES`                                                                                                                                    | Number of TMDB discover pages per list in a sync                      | Optional                                                                          | all                | Number (int)           | `5` (`sync.service.ts:31`)                                           | `apps/api/src/sync/sync.service.ts:31`                                                                                           | Non-numeric → `NaN` → TMDB discover loops run zero times → `catalog:tmdb` SUCCESS with 0 titles (inferred from code)                                                                                                                                                                 | No                                                                                                                                                                       | None                                                                           |
| `CATALOG_SOURCES`                                                                                                                               | Which catalog sources a sync runs, comma-separated (`tmdb`, `tvmaze`) | Optional                                                                          | all                | String (CSV)           | `'tmdb,tvmaze'` (`sync.service.ts:35`)                               | `apps/api/src/sync/sync.service.ts:35-52`                                                                                        | Unknown names are ignored with a warning; if no listed source can run, the sync throws "No catalog source available"                                                                                                                                                                 | No                                                                                                                                                                       | Trim + lower-case only                                                         |
| `TVMAZE_LIMIT`                                                                                                                                  | Max TVMaze series imported per sync                                   | Optional                                                                          | all                | Number (int)           | `300` (`tvmaze.ts:134`)                                              | `apps/api/src/sync/tvmaze.ts:134`                                                                                                | Non-numeric → `NaN` → `slice(0, NaN)` imports nothing (inferred from code)                                                                                                                                                                                                           | No                                                                                                                                                                       | None                                                                           |
| `PORT`                                                                                                                                          | API HTTP listen port                                                  | Optional                                                                          | all                | Number                 | `4000` (`main.ts:22`)                                                | `apps/api/src/main.ts:22`                                                                                                        | Non-numeric → `Number()` gives `NaN` → `listen` fails at startup (Node behaviour; not tested)                                                                                                                                                                                        | No                                                                                                                                                                       | None                                                                           |
| `WEB_ORIGIN`                                                                                                                                    | Single allowed CORS origin                                            | Optional                                                                          | all                | URL (origin)           | `'http://localhost:3000'` (`main.ts:11`)                             | `apps/api/src/main.ts:11`                                                                                                        | Wrong/missing in deployed envs → browser blocks client-side API calls (watchlist buttons etc.) from the web origin; server-side Next.js fetches are unaffected                                                                                                                       | No                                                                                                                                                                       | None                                                                           |
| `NODE_ENV`                                                                                                                                      | Enables Swagger UI when not `production`                              | Optional                                                                          | all                | String                 | unset ⇒ treated as non-production                                    | `apps/api/src/main.ts:15`                                                                                                        | Unset in production → Swagger UI and spec exposed at `/api/docs`                                                                                                                                                                                                                     | No                                                                                                                                                                       | None                                                                           |
| `NEXT_PUBLIC_API_URL`                                                                                                                           | Base URL of the API for the web app                                   | Optional in code; needed for any non-local deployment                             | all                | URL                    | `'http://localhost:4000/api/v1'` (`lib/api.ts:5`, `lib/client.ts:2`) | `apps/web/lib/api.ts:5`, `apps/web/lib/client.ts:2`                                                                              | Unset in a deployed build → web calls `localhost`; pages show "Couldn't reach the API" (`apps/web/app/page.tsx`)                                                                                                                                                                     | No — **public**, shipped to browsers                                                                                                                                     | None                                                                           |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID`, `_MEASUREMENT_ID` (7 vars) | Firebase web app config                                               | Optional (Firebase stays off unless `API_KEY`, `PROJECT_ID` and `APP_ID` are set) | all                | String                 | none                                                                 | `apps/web/lib/firebase.ts:7-13`                                                                                                  | Missing: `getFirebaseApp()` returns null and Analytics does not start (`firebase.ts:16-22`). Missing `MEASUREMENT_ID` alone: app initialises, Analytics skipped (`firebase.ts:31`)                                                                                                   | No — **public**; Firebase web config identifies the project and is shipped to browsers by design. The API key should be restricted to the site's domains in Google Cloud | Presence check only (`firebase.ts:16`)                                         |
| `TEST_DATABASE_URL`                                                                                                                             | Separate DB for integration tests                                     | Optional (tests only)                                                             | testing            | URL                    | falls back to `DATABASE_URL`                                         | `apps/api/test/global-setup.ts:6`, `apps/api/test/api.int-spec.ts:16`                                                            | Unset → tests run against `DATABASE_URL` and **TRUNCATE its tables** (`api.int-spec.ts:24`)                                                                                                                                                                                          | **Yes**                                                                                                                                                                  | None                                                                           |

### 3.2 Tooling variables

| Variable            | Purpose                    | Req./Opt. | Type   | Default                          | Used in           | Sensitive |
| ------------------- | -------------------------- | --------- | ------ | -------------------------------- | ----------------- | --------- |
| `BENCH_URL`         | API base URL to benchmark  | Optional  | URL    | `'http://localhost:4000/api/v1'` | `bench/run.mjs:6` | No        |
| `BENCH_DURATION`    | Seconds per benchmark case | Optional  | Number | `10`                             | `bench/run.mjs:7` | No        |
| `BENCH_CONNECTIONS` | Concurrent connections     | Optional  | Number | `50`                             | `bench/run.mjs:8` | No        |

### 3.3 CI/CD and container variables

| Variable                                            | Where                                 | Kind                                            | Purpose                                     | Sensitive               |
| --------------------------------------------------- | ------------------------------------- | ----------------------------------------------- | ------------------------------------------- | ----------------------- |
| `STAGING_API_DEPLOY_HOOK`                           | `.github/workflows/cd.yml:28`         | GitHub **secret**                               | Deploy-hook URL called on push to `develop` | **Yes**                 |
| `PRODUCTION_API_DEPLOY_HOOK`                        | `.github/workflows/cd.yml:28`         | GitHub **secret**                               | Deploy-hook URL called on `v*.*.*` tags     | **Yes**                 |
| `HOOK`                                              | `.github/workflows/cd.yml:28-31`      | Step-local env                                  | Holds whichever hook applies                | **Yes**                 |
| `GH_TOKEN`                                          | `.github/workflows/cd.yml:34`         | From `github.token` (platform)                  | Auth for `gh release create`                | **Yes**                 |
| `GITHUB_REF_NAME`                                   | `.github/workflows/cd.yml:35`         | Injected by GitHub Actions                      | Tag name for the release                    | No                      |
| `DATABASE_URL`, `JWT_SECRET`                        | `.github/workflows/ci.yml:43-44`      | Job env (literal values)                        | Integration test DB and CI-only signing key | Test-only values        |
| `NEXT_PUBLIC_API_URL`                               | `ci.yml:63`, `cd.yml:25`              | Step env (literal)                              | Build-time value for verification builds    | No                      |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `docker-compose.yml:5-7`, `ci.yml:38` | Consumed by the Postgres image, not by app code | Create the local / CI database              | Dev/CI-only credentials |

**Total distinct variable names: 30** (19 application, 3 benchmark, 5 CI/CD-specific, 3 Postgres-container).

## 4. Required Variables

Required for the API process to start: **`DATABASE_URL`**, **`JWT_SECRET`**.
Required for a specific feature: **`TMDB_API_KEY`** for the TMDB source (movies + series). Without it, the default `CATALOG_SOURCES` still imports TV series from TVMaze, which needs no key.
No variable is required for the web app to start (it falls back to a localhost API URL).

## 5. Optional Variables

`TMDB_REGION`, `SYNC_PAGES`, `CATALOG_SOURCES`, `TVMAZE_LIMIT`, `PORT`, `WEB_ORIGIN`, `NODE_ENV`, `NEXT_PUBLIC_API_URL`, `TEST_DATABASE_URL`, `BENCH_URL`, `BENCH_DURATION`, `BENCH_CONNECTIONS`.
CI/CD deploy hooks are optional: `cd.yml:30` skips the deploy with a warning when unset.

## 6. Frontend/Public Variables

| Variable                     | Exposure                                                                                                                                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`        | Inlined into the client JavaScript bundle (used by `'use client'` module `apps/web/lib/client.ts`). Public by design; contains no credential.                                                                               |
| `NEXT_PUBLIC_FIREBASE_*` (7) | Inlined into the client bundle by `apps/web/lib/firebase.ts`. Public by design (Firebase web config); not credentials. Restrict the API key by HTTP referrer in Google Cloud and protect data with Firebase Security Rules. |

No other variable is referenced in `apps/web`. (Updated: the Firebase variables above were added after the original audit.) Verified: `grep process.env` over `apps/web` returns only the two lines above.

## 7. Backend/Private Variables

`DATABASE_URL`, `JWT_SECRET`, `TMDB_API_KEY`, `TMDB_REGION`, `SYNC_PAGES`, `CATALOG_SOURCES`, `TVMAZE_LIMIT`, `PORT`, `WEB_ORIGIN`, `NODE_ENV`, `TEST_DATABASE_URL` — read only in `apps/api`, never in `apps/web`.

## 8. Development Configuration

Evidence: `README.md` Quick start, `apps/api/.env.example`, `apps/web/.env.example`, `docker-compose.yml`.

```dotenv
# apps/api/.env
DATABASE_URL=<postgresql-url-matching-docker-compose-credentials>
JWT_SECRET=<random-string-at-least-32-chars>
TMDB_API_KEY=<your-tmdb-v3-key-or-v4-token>
TMDB_REGION=IN
PORT=4000
WEB_ORIGIN=http://localhost:3000
# SYNC_PAGES=5          # optional, not in .env.example

# apps/web/.env.local
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
```

- The Postgres container (`docker-compose.yml:5-7`) defines the DB user, password and database name; `DATABASE_URL` in `apps/api/.env.example:1` is written to match them.
- `apps/api/.env.example:2` contains a placeholder `JWT_SECRET` that is **shorter than 32 characters**, so an unedited copy makes the API refuse to start (`auth.module.ts:13`) — this forces developers to set a real value. The same line contains an inline `#` comment with a generator command; dotenv 16 strips unquoted inline comments.

## 9. Testing Configuration

- **Unit tests** (`npm test`, Jest config in `apps/api/package.json`): use no environment variables; secrets are constructed inline in the specs (e.g. `apps/api/src/auth/auth.service.spec.ts`).
- **Integration tests** (`npm run test:int`, `apps/api/test/jest-int.config.js`):
  - `global-setup.ts:6-7` sets `DATABASE_URL = TEST_DATABASE_URL ?? DATABASE_URL`, then runs `prisma migrate deploy`.
  - `api.int-spec.ts:16-17` repeats that and sets a fallback `JWT_SECRET` only if none is set.
  - `api.int-spec.ts:24` **truncates all main tables** — never point these tests at a database with data you need.
- **CI** (`ci.yml:42-44`): sets `DATABASE_URL` (to the service container's `streamsphere_test` DB) and a CI-only `JWT_SECRET`; `TEST_DATABASE_URL` is not used there.

## 10. Staging Configuration

**Unknown — requires verification.** The repository contains no staging environment file or platform config. Evidence that exists:

- `cd.yml` deploys to a GitHub Environment named `staging` on push to `develop` via `STAGING_API_DEPLOY_HOOK`.
- `docs/HLD.md` names Vercel (web), Render/Railway (API), Neon (DB) as _planned_ — not verified configuration.
  Staging would need at least `DATABASE_URL`, `JWT_SECRET`, `TMDB_API_KEY`, `WEB_ORIGIN` (the staging web origin), `NODE_ENV=production`, and a web build with `NEXT_PUBLIC_API_URL` pointing at the staging API (inferred from §3 defaults).

## 11. Production Configuration

**Unknown — requires verification.** Same evidence situation as staging (`cd.yml` environment `production`, triggered by `v*.*.*` tags, hook `PRODUCTION_API_DEPLOY_HOOK`). Code-derived requirements:

- `JWT_SECRET` must differ from staging and development (not enforced by code).
- `NODE_ENV=production` must be set explicitly or Swagger is served (`main.ts:15`). Whether the hosting platform sets it automatically is unknown.
- `WEB_ORIGIN` must be the production web origin.
- `NEXT_PUBLIC_API_URL` must be present **at web build time** on the web host.

## 12. Docker and CI/CD Variables

- `docker-compose.yml` runs **only Postgres**; the API and web run on the host. Container vars: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (lines 5-7), port `5432` published.
- `ci.yml`:
  - `quality` job: no env vars.
  - `integration` job: Postgres service with `POSTGRES_*` (line 38), job env `DATABASE_URL`, `JWT_SECRET` (lines 43-44).
  - `build` job: `NEXT_PUBLIC_API_URL` set to a localhost URL for the build (line 63).
- `cd.yml`:
  - builds with `NEXT_PUBLIC_API_URL=https://example.invalid/api/v1` (line 25) — this artifact is **not deployed** (the web deploy is described as Vercel's Git integration, `cd.yml:6`), so the placeholder is harmless but the build only checks compilation.
  - deploy hook chosen by ref (line 28); release step uses `GH_TOKEN` and `GITHUB_REF_NAME` (lines 34-35).
- **Required GitHub configuration (not in repo):** secrets `STAGING_API_DEPLOY_HOOK`, `PRODUCTION_API_DEPLOY_HOOK`; GitHub Environments `staging` and `production` (created automatically on first use if absent — GitHub behaviour).

## 13. Variable Dependencies and Relationships

| Relationship                              | Detail                                                                                                          |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `WEB_ORIGIN` ↔ web URL                    | Must equal the origin serving `apps/web`, or browser calls from `lib/client.ts` are blocked by CORS             |
| `NEXT_PUBLIC_API_URL` ↔ `PORT` + API host | Must point to `<api-host>:<PORT>/api/v1` (`setGlobalPrefix('api/v1')`, `main.ts:12`)                            |
| `DATABASE_URL` ↔ `POSTGRES_*`             | In local/CI, the URL credentials and DB name must match the container's `POSTGRES_*` values                     |
| `TEST_DATABASE_URL` → `DATABASE_URL`      | Overrides it for integration tests; otherwise tests use (and truncate) `DATABASE_URL`                           |
| `TMDB_API_KEY` length                     | ≤ 40 chars ⇒ sent as `api_key` query parameter; > 40 ⇒ sent as `Authorization: Bearer` (`tmdb.client.ts:11-15`) |
| `JWT_SECRET` ↔ all API instances          | Every API instance must share the same value or tokens issued by one are rejected by another                    |
| `BENCH_URL` ↔ `NEXT_PUBLIC_API_URL`       | Same shape; both default to the local API                                                                       |

## 14. Defaults and Fallback Behavior

| Variable              | Fallback                                                                                                                                 | Where                                     | Risk                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| `TMDB_REGION`         | `'IN'`                                                                                                                                   | `sync.service.ts:89`, `tvmaze.ts:134`     | None (intended market)                                               |
| `SYNC_PAGES`          | `5`                                                                                                                                      | `sync.service.ts:31`                      | None; invalid values silently produce an empty TMDB sync             |
| `CATALOG_SOURCES`     | `'tmdb,tvmaze'`                                                                                                                          | `sync.service.ts:35`                      | None                                                                 |
| `TVMAZE_LIMIT`        | `300`                                                                                                                                    | `tvmaze.ts:134`                           | None                                                                 |
| `PORT`                | `4000`                                                                                                                                   | `main.ts:22`                              | None                                                                 |
| `WEB_ORIGIN`          | `'http://localhost:3000'`                                                                                                                | `main.ts:11`                              | Deployed env without it silently breaks client-side calls            |
| `NODE_ENV`            | unset ⇒ dev behaviour                                                                                                                    | `main.ts:15`                              | **Production falls back to development behaviour** (Swagger exposed) |
| `NEXT_PUBLIC_API_URL` | `'http://localhost:4000/api/v1'`                                                                                                         | `lib/api.ts:5`, `lib/client.ts:2`         | Deployed build without it points at localhost                        |
| `TMDB_API_KEY`        | TMDB source skipped                                                                                                                      | `sync.service.ts:43`                      | Logged as a warning; nightly run continues with TVMaze               |
| `TEST_DATABASE_URL`   | `DATABASE_URL`                                                                                                                           | `global-setup.ts:6`, `api.int-spec.ts:16` | Tests may truncate the dev database                                  |
| `JWT_SECRET`          | `'x' × 32` **only** in `apps/api/src/openapi.ts:8` (spec generator, never serves traffic) and `apps/api/test/api.int-spec.ts:17` (tests) | —                                         | Not reachable from `main.ts`; the runtime has **no** fallback        |
| `DATABASE_URL`        | none                                                                                                                                     | —                                         | —                                                                    |

## 15. Security and Exposure Risks

| #   | Finding                                                                                                                                                                                                                                                                                   | Severity                     | Evidence                |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------- |
| S1  | Swagger UI/spec served when `NODE_ENV` ≠ `production`; nothing forces production deployments to set it                                                                                                                                                                                    | Medium                       | `main.ts:15`            |
| S2  | TMDB v3 key is sent as a URL query parameter, so it can appear in proxy/HTTP access logs outside the app. The app's own error messages include only the path, not the key (`tmdb.client.ts:21`)                                                                                           | Low                          | `tmdb.client.ts:13`     |
| S3  | No central startup validation: invalid `PORT`, `SYNC_PAGES`, `WEB_ORIGIN`, `TMDB_REGION` are accepted silently                                                                                                                                                                            | Low                          | §18                     |
| S4  | Integration tests truncate whatever database `DATABASE_URL` points to when `TEST_DATABASE_URL` is unset                                                                                                                                                                                   | Medium (data loss, dev only) | `api.int-spec.ts:24`    |
| S5  | Committed credentials: the Postgres password in `docker-compose.yml:6` / `ci.yml:38`, the matching URL in `apps/api/.env.example:1` and `ci.yml:43`, and a CI-only `JWT_SECRET` in `ci.yml:44`. All are local/CI-only values, but they must **never** be reused for staging or production | Low                          | listed lines            |
| S6  | ~~Nightly sync failure invisible when `TMDB_API_KEY` is missing~~ — **resolved**: the skip is now logged as a warning and each source writes its own `SyncLog` row                                                                                                                        | —                            | `sync.service.ts:43-45` |
| S7  | Same `JWT_SECRET` across environments would let a token from one environment work in another; nothing in code prevents reuse                                                                                                                                                              | Process risk                 | `auth.module.ts:12`     |
| —   | **Checked, not found:** secrets in frontend code (only `NEXT_PUBLIC_API_URL` is used there); `.env` files in git history; env values written to logs (no `console.log`/Logger call prints `process.env`)                                                                                  | —                            | grep over `apps/`       |

## 16. Missing or Undocumented Variables

| Variable                                                | Referenced in code                        | In `.env.example`?   | Documented elsewhere?          |
| ------------------------------------------------------- | ----------------------------------------- | -------------------- | ------------------------------ |
| `SYNC_PAGES`                                            | `sync.service.ts:31`                      | **No**               | `docs/LLD.md` §6               |
| `NODE_ENV`                                              | `main.ts:15`                              | **No**               | **No** (only this file)        |
| `TEST_DATABASE_URL`                                     | `global-setup.ts:6`, `api.int-spec.ts:16` | **No**               | **No** (only this file)        |
| `BENCH_URL`, `BENCH_DURATION`, `BENCH_CONNECTIONS`      | `bench/run.mjs:6-8`                       | No (tooling)         | Comment in `bench/run.mjs:2-3` |
| `STAGING_API_DEPLOY_HOOK`, `PRODUCTION_API_DEPLOY_HOOK` | `cd.yml:28`                               | n/a (GitHub secrets) | Comment in `cd.yml:3-5`        |

**Naming consistency:** no inconsistent names found. `DATABASE_URL`, `JWT_SECRET` and `NEXT_PUBLIC_API_URL` are spelled identically in code, example files and workflows. The API base URL has two names by design: `NEXT_PUBLIC_API_URL` (web) and `BENCH_URL` (bench).

## 17. Unused or Potentially Obsolete Variables

**None found.** All 8 variables in `apps/api/.env.example` and the 8 in `apps/web/.env.example` are referenced in code (cross-checked with a repository-wide grep excluding `node_modules`, `.next`, `dist`).

## 18. Configuration Validation

| Variable       | Validation present                                                       | Where                                    |
| -------------- | ------------------------------------------------------------------------ | ---------------------------------------- |
| `JWT_SECRET`   | Presence + length ≥ 32; startup aborts otherwise                         | `auth.module.ts:13`                      |
| `DATABASE_URL` | Implicit (Prisma URL parsing and connection at startup)                  | `prisma.module.ts` `onModuleInit`        |
| `TMDB_API_KEY` | Presence decides whether the TMDB source runs; non-empty check in client | `sync.service.ts:43`, `tmdb.client.ts:7` |
| All others     | **None**                                                                 | —                                        |

There is no schema-based validation (e.g. a Nest `ConfigModule` with Joi/zod); `@nestjs/config` is not a dependency (`apps/api/package.json`).

## 19. Safe Setup Instructions

Based only on repository evidence (`README.md`, example files):

1. `cp apps/api/.env.example apps/api/.env` and `cp apps/web/.env.example apps/web/.env.local`.
2. In `apps/api/.env` set:
   - `JWT_SECRET=<random-string-at-least-32-chars>` (generator command is in the example file's comment)
   - `TMDB_API_KEY=<your-tmdb-key>` (from your TMDB account settings)
3. Keep `DATABASE_URL` consistent with `docker-compose.yml`, or point it at your own Postgres: `DATABASE_URL=<your-database-url>`.
4. Optional for tests: `TEST_DATABASE_URL=<separate-test-database-url>` so integration tests don't truncate your dev data.
5. Never commit `.env` / `.env.local` (already git-ignored); never reuse local/CI credentials elsewhere.
6. For deployed environments: set the variables in the hosting platform's secret settings, set `NODE_ENV=production`, set `WEB_ORIGIN` to the web origin, and set `NEXT_PUBLIC_API_URL` **before** the web build. Exact platform steps are **not documented in the repository**.

## 20. Known Limitations and Unknowns

- Staging and production values, hosting platforms and whether they inject `NODE_ENV`/`PORT`: **Unknown — requires verification** (no platform config in the repo).
- Server time zone: the nightly sync uses `@Cron('0 3 * * *')` (`sync.service.ts:22`) with no time zone option, so it runs at 03:00 **server local time**. `docs/HLD.md` says "03:00 IST"; on a UTC host it would run at 08:30 IST. **Unverified.**
- Hardcoded settings that could become env vars (left unchanged):
  - TMDB base URLs: `tmdb.client.ts:1-2`
  - Rate limits: `app.module.ts:15`, `auth.controller.ts:17`
  - JWT lifetime `7d`: `auth.module.ts:14`
  - bcrypt cost `10`: `auth.service.ts:17`
  - Sync languages: `sync.service.ts:9`; TVMaze language/genre/provider maps: `tvmaze.ts`
  - Cron schedule: `sync.service.ts:22`
  - Auth cookie lifetime: `apps/web/lib/client.ts:11`
  - Image host allow-list: `apps/web/next.config.ts:3`
- The web server-side fetch (`lib/api.ts`) and the browser use the same `NEXT_PUBLIC_API_URL`; there is no separate internal URL for server-to-server calls.
- Behaviour on invalid `PORT` / `SYNC_PAGES` is inferred from code, not executed.
- `apps/api/.env` exists locally. Its values were **not read**; only the variable names were checked, and they match the example file.
