<p align="center">
  <img src="docs/readme/banner.png" alt="StreamSphere — search once, see where to watch across every OTT app in India" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Python-Tech-Squad/StreamSphere/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Python-Tech-Squad/StreamSphere/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Python" src="https://img.shields.io/badge/Python-3.10%2B-7FFF00?style=flat-square&logo=python&logoColor=7FFF00&labelColor=0b0b0c">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-0.162-7FFF00?style=flat-square&logo=fastapi&logoColor=7FFF00&labelColor=0b0b0c">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-7FFF00?style=flat-square&logo=nextdotjs&logoColor=7FFF00&labelColor=0b0b0c">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-16-7FFF00?style=flat-square&logo=postgresql&logoColor=7FFF00&labelColor=0b0b0c">
  <img alt="Tests" src="https://img.shields.io/badge/tests-56%20passing-7FFF00?style=flat-square&logo=pytest&logoColor=7FFF00&labelColor=0b0b0c">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-7FFF00?style=flat-square&labelColor=0b0b0c"></a>
</p>

<p align="center">
  <a href="https://stream-sphere-pink.vercel.app"><img alt="Open the live site" src="https://img.shields.io/badge/%E2%96%B6%20Live%20site-stream--sphere--pink.vercel.app-7FFF00?style=for-the-badge&labelColor=0b0b0c"></a>
  <a href="https://streamsphere-api-qsds.onrender.com/api/v1/health"><img alt="Live API status" src="https://img.shields.io/badge/API-Render-7FFF00?style=for-the-badge&logo=render&logoColor=7FFF00&labelColor=0b0b0c"></a>
</p>

<p align="center">
  <a href="#-overview"><b>Overview</b></a> ·
  <a href="#-screenshots"><b>Screenshots</b></a> ·
  <a href="#-features"><b>Features</b></a> ·
  <a href="#-architecture"><b>Architecture</b></a> ·
  <a href="#-getting-started"><b>Getting started</b></a> ·
  <a href="#-api"><b>API</b></a> ·
  <a href="#-team"><b>Team</b></a> ·
  <a href="#-documentation"><b>Docs</b></a>
</p>

---

## 📌 Overview

People in India pay for several streaming apps — Netflix, Prime Video, JioHotstar, SonyLIV, ZEE5 and more — and waste time opening each one to find out where a movie or show is available.

**StreamSphere** is a content aggregator that answers _“where can I watch this?”_ in one search:

- 🔎 **One search across every platform**: movies and series in Hindi, Tamil, Telugu, Malayalam, Kannada, Bengali, Marathi, English and more.
- 📺 **Where to watch in India**: every service carrying a title, with its offer type (Subscription, Free, Ads, Rent, Buy), and an **“Included in your plan”** badge when it's on a service you pay for.
- 🔖 **Your space**: your services, favourite languages and genres, a watchlist, _Mark watched_, and a month-by-month **watch history**.
- 🔐 **Sign in** with email + password or **Google**.
- 🛠️ **Admin panel**, plus a **nightly sync** that keeps the catalog fresh.

---

### 🌐 Live

| What        | Where                                             | Hosted on          |
| ----------- | ------------------------------------------------- | ------------------ |
| **Website** | **https://stream-sphere-pink.vercel.app**         | Vercel             |
| API         | https://streamsphere-api-qsds.onrender.com/api/v1 | Render (Singapore) |
| Database    | PostgreSQL 16                                     | Neon (Singapore)   |

> [!NOTE]
> The API runs on Render's free plan, which sleeps after 15 idle minutes. If the first page takes about 30 seconds to load, it is waking up; after that it is fast. How it is deployed: [docs/DEPLOY.md](docs/DEPLOY.md).

---

## 📸 Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/guide-assets/01-home.png" alt="Home page"><p align="center"><sub><b>Home</b>: featured title and “Top 10 in India today”</sub></p></td>
    <td width="50%"><img src="docs/guide-assets/03-search.png" alt="Browse and search page"><p align="center"><sub><b>Browse and search</b>: filter by app, language, genre or year</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/guide-assets/06-title-series.png" alt="Title page"><p align="center"><sub><b>Title page</b>: where to watch, ratings, cast, similar titles</sub></p></td>
    <td><img src="docs/readme/profile.png" alt="Profile and watch history"><p align="center"><sub><b>Profile</b>: counters, continue watching, watch history</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/guide-assets/14-onboarding.png" alt="My services"><p align="center"><sub><b>My services</b>: pick the apps you pay for</sub></p></td>
    <td><img src="docs/guide-assets/17-admin.png" alt="Admin panel"><p align="center"><sub><b>Admin</b>: catalog counts and sync history</sub></p></td>
  </tr>
</table>

<p align="center">
  <img src="docs/guide-assets/09-team-front.png" alt="Team card front" width="24%">
  <img src="docs/guide-assets/11-team-back.png" alt="Team card back" width="24%">
  <img src="docs/guide-assets/19-mobile-home.png" alt="Mobile home" width="19%">
  <img src="docs/guide-assets/20-mobile-search.png" alt="Mobile search" width="19%">
  <br><sub>Footer team flip card (front and back) · the site on a phone</sub>
</p>

---

## ✨ Features

| Feature                 | What the user gets                                                                                           | How it works                                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Universal search**    | Filters (platform, language, genre, year, type, _only my services_) and sorting (popular, top rated, newest) | Case-insensitive SQL search with a stable `id` tiebreaker. When results are few, titles are **imported live** from OMDb, TMDB and TVmaze, then the search runs again (waits at most 4.5 s). |
| **Where to watch**      | Official app icons, offer type, _Included in your plan_                                                      | `Availability` rows per title, provider, region and offer type; marked _owned_ when the provider is in the user's subscriptions.                                                            |
| **Watchlist & history** | Want to watch / Watching / Watched, _Mark watched_, monthly timeline                                         | One row per user + title (upsert); `watchedAt` is stored only while the status is _Watched_.                                                                                                |
| **Accounts**            | Email + password, _Continue with Google_                                                                     | bcrypt hashes, JWT (HS256, 7 days); Google ID tokens verified with Google's public keys (RS256).                                                                                            |
| **Personal feed**       | _New on your services_, rows in your languages                                                               | `GET /feed/home` builds each row with one query, personalised when signed in.                                                                                                               |
| **Admin**               | Stats, _Run catalog sync_, sync history                                                                      | Admin role checked in the database on every call; one sync at a time; each run logged.                                                                                                      |
| **Nightly sync**        | Fresh data without anyone pressing a button                                                                  | APScheduler job at 03:00 inside the API; a missed run catches up.                                                                                                                           |
| **Premium UI**          | Dark green theme, smooth scrolling, transitions, skeletons, 404 / error pages                                | Server-rendered Next.js; AVIF/WebP images; effects pause off-screen; respects _reduce motion_.                                                                                              |
| **Team card**           | Five members; hover shows each GitHub handle; the admin bar flips to the developer card                      | React state + CSS 3D flip; click outside or <kbd>Esc</kbd> to flip back; keyboard accessible.                                                                                               |

---

## 🏗️ Architecture

StreamSphere is a **three-tier** application in a **monorepo**: a Next.js website, a Python FastAPI REST API and a PostgreSQL database.

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#eef9df','primaryTextColor':'#16161a','primaryBorderColor':'#3d7a00','lineColor':'#3d7a00','edgeLabelBackground':'#ffffff','fontFamily':'Segoe UI, Arial'}}}%%
flowchart LR
    U(["👤 Browser<br/>desktop / phone"]) -->|HTTPS| W["<b>Next.js 16 web</b><br/>React 19 · Tailwind 4<br/>apps/web · :3000"]
    U -.->|Google popup| F[("Firebase Auth")]
    W -->|"REST /api/v1 + JWT"| A["<b>FastAPI (Python)</b><br/>SQLAlchemy async · APScheduler<br/>apps/api-py · :4000"]
    A -->|SQL| D[("<b>PostgreSQL 16</b><br/>Docker · Alembic")]
    A -->|import| T["TMDB<br/><sub>movies · series · India offers</sub>"]
    A -->|import| V["TVmaze<br/><sub>series · cast · channel</sub>"]
    A -->|import| O["OMDb<br/><sub>IMDb movies · series</sub>"]
    classDef srv fill:#0b0b0c,color:#ffffff,stroke:#7FFF00,stroke-width:2px
    class W,A srv
```

<details>
<summary><b>Inside the API: the layers every request passes through</b></summary>

```mermaid
%%{init: {'theme':'base','flowchart':{'wrappingWidth':460},'themeVariables':{'primaryColor':'#eef9df','primaryTextColor':'#16161a','primaryBorderColor':'#3d7a00','lineColor':'#3d7a00','edgeLabelBackground':'#ffffff'}}}%%
flowchart TB
    H["HTTP: uvicorn → CORS → rate limit (slowapi) → security headers → error handlers"] --> R
    R["Routers · app/routers/<br/>auth · catalog · me · watchlist · admin"] --> DEP
    DEP["Dependencies · app/security.py<br/>optional_user · current_user (401) · admin_user (403) · get_session"] --> S
    S["Services · app/catalog.py · app/sync/<br/>search · title detail · home feed · SyncService"] --> M
    M["Data · app/models.py · app/db.py<br/>12 SQLAlchemy models · asyncpg pool · Alembic"] --> PG[("PostgreSQL 16")]
```

</details>

<details>
<summary><b>How the catalog is filled</b></summary>

```mermaid
%%{init: {'theme':'base','flowchart':{'wrappingWidth':460},'themeVariables':{'primaryColor':'#eef9df','primaryTextColor':'#16161a','primaryBorderColor':'#3d7a00','lineColor':'#3d7a00','edgeLabelBackground':'#ffffff'}}}%%
flowchart LR
    Q["User search<br/>/search?q=kantara"] --> SS
    N["Nightly job 03:00<br/>or admin “Run sync”"] --> SS
    C["CLI<br/>npm run sync"] --> SS
    SS{{"SyncService<br/>1 h query cache · 2 in flight · 20/min<br/>OMDb ≤ 900 calls/day"}} --> OM["OmdbSync"] & TM["TMDB import"] & TV["TvmazeSync"]
    OM & TM & TV --> DB[("PostgreSQL")]
```

Titles keep the id they have in each source (`tmdbId`, `tvmazeId`, `imdbId`). A title arriving from a second source is matched by **type + name + year** and linked instead of duplicated.
</details>

<details>
<summary><b>Database (12 tables)</b></summary>

```mermaid
%%{init: {'theme':'base','flowchart':{'wrappingWidth':460},'themeVariables':{'primaryColor':'#eef9df','primaryTextColor':'#16161a','primaryBorderColor':'#3d7a00','lineColor':'#3d7a00','edgeLabelBackground':'#ffffff'}}}%%
erDiagram
    User ||--o| UserPreference : has
    User ||--o{ UserSubscription : pays_for
    User ||--o{ WatchlistItem : keeps
    Provider ||--o{ UserSubscription : ""
    Title ||--o{ WatchlistItem : ""
    Title ||--o{ Availability : streams_on
    Provider ||--o{ Availability : ""
    Title ||--o{ TitleGenre : ""
    Genre ||--o{ TitleGenre : ""
    Title ||--o{ Credit : ""
    Person ||--o{ Credit : ""
    User {
        string id PK
        string email UK
        string passwordHash
        string googleUid UK
        enum role
    }
    Title {
        int id PK
        int tmdbId
        int tvmazeId UK
        string imdbId UK
        enum type
        string name
        string language
        float rating
    }
    WatchlistItem {
        string userId PK
        int titleId PK
        enum status
        datetime watchedAt
    }
    Availability {
        int titleId
        int providerId
        string region
        enum offerType
    }
```

`SyncLog` records every import run. Enums: `Role`, `TitleType`, `OfferType`, `WatchStatus`.
</details>

### Tech stack

| Layer            | Technology                                                        | Why                                                                              |
| ---------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Front end        | **Next.js 16** (App Router), **React 19**, TypeScript             | Server rendering for speed and SEO, file-based routing, image optimisation       |
| Styling & motion | **Tailwind CSS 4**, Motion, Lenis                                 | Consistent green theme (`#7FFF00`), smooth transitions; respects _reduce motion_ |
| API              | **Python · FastAPI**, Pydantic 2, uvicorn                         | Async, validation from type hints, automatic OpenAPI docs                        |
| Database         | **PostgreSQL 16**, **SQLAlchemy 2** (async, asyncpg), **Alembic** | Relational data with constraints; versioned migrations                           |
| Auth             | bcrypt, PyJWT, Firebase (Google)                                  | Safe password storage, stateless tokens, one-click Google sign-in                |
| Jobs & limits    | APScheduler, slowapi, httpx                                       | Nightly sync, rate limits, async HTTP to the data sources                        |
| Data             | **TMDB**, **TVmaze**, **OMDb**                                    | Movies, series and India streaming offers                                        |
| Quality          | pytest, Ruff, ESLint, Prettier, pip-audit, npm audit              | Tests, lint, formatting and dependency security in CI                            |
| DevOps           | Docker, GitHub Actions                                            | Same database everywhere; checks on every pull request                           |

---

## 🚀 Getting started

### Prerequisites

| Tool           | Version       | Check              |
| -------------- | ------------- | ------------------ |
| Python         | 3.10 or newer | `python --version` |
| Node.js        | 22 or newer   | `node -v`          |
| Docker Desktop | any recent    | `docker -v`        |
| Git            | any           | `git --version`    |

Free API keys (optional, but recommended): [TMDB](https://www.themoviedb.org/settings/api) for India streaming offers, and [OMDb](https://www.omdbapi.com/apikey.aspx) for movies. TVmaze needs no key.

### First-time setup

```bash
git clone https://github.com/Python-Tech-Squad/StreamSphere.git
cd StreamSphere

npm install                                    # website packages
npm run setup:api                              # Python virtual env + API packages

cp apps/api-py/.env.example apps/api-py/.env   # then set JWT_SECRET, TMDB_API_KEY, OMDB_API_KEY
cp apps/web/.env.example apps/web/.env.local   # then set the NEXT_PUBLIC_FIREBASE_* values

npm run db:up                                  # PostgreSQL in Docker
npm run db:migrate                             # create the tables (Alembic)
npm run sync                                   # import the catalog (a few minutes)
```

### Every day

```bash
npm run db:up      # 1. database (Docker Desktop must be running)
npm run dev:api    # 2. API  → http://localhost:4000/api/docs
npm run dev:web    # 3. web  → http://localhost:3000
```

Make yourself an admin after registering on the site: `npm run make-admin -- you@example.com`.

> [!NOTE]
> On Windows, `npm run dev:api` restarts the server itself when you save a Python file. uvicorn's own reloader sends Ctrl+C to the whole terminal there, which used to stop npm and the database too.

### Environment variables

<details>
<summary><b>API: <code>apps/api-py/.env</code></b></summary>

| Variable              | Required | Purpose                                                                              |
| --------------------- | :------: | ------------------------------------------------------------------------------------ |
| `DATABASE_URL`        |    ✅    | PostgreSQL connection, e.g. `postgresql://stream:stream@localhost:5432/streamsphere` |
| `JWT_SECRET`          |    ✅    | 32+ random characters used to sign login tokens                                      |
| `TMDB_API_KEY`        |          | TMDB v3 key or v4 token (movies, series, India offers)                               |
| `TMDB_REGION`         |          | Region for offers (default `IN`)                                                     |
| `OMDB_API_KEY`        |          | OMDb key: movies and series added during search                                      |
| `OMDB_DAILY_LIMIT`    |          | Calls per day before OMDb pauses (default `900`)                                     |
| `CATALOG_SOURCES`     |          | `tmdb,tvmaze` (default)                                                              |
| `TVMAZE_LIMIT`        |          | Max TVmaze series per sync (default `300`)                                           |
| `WEB_ORIGIN`          |          | Website origin allowed by CORS (default `http://localhost:3000`)                     |
| `FIREBASE_PROJECT_ID` |          | Enables Google sign-in (`POST /auth/google`)                                         |
| `APP_ENV`             |          | `production` hides the API docs                                                      |

</details>

<details>
<summary><b>Web: <code>apps/web/.env.local</code></b></summary>

| Variable                 | Purpose                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`    | API base URL, e.g. `http://localhost:4000/api/v1`                                                             |
| `NEXT_PUBLIC_FIREBASE_*` | Firebase web app config (API key, auth domain, project id, storage bucket, sender id, app id, measurement id) |

</details>

Full contract: [ENV-CONTRACTS.md](ENV-CONTRACTS.md). Never commit `.env` files; they are git-ignored.

### Scripts

| Command                                | What it does                                                 |
| -------------------------------------- | ------------------------------------------------------------ |
| `npm run setup:api`                    | Create `apps/api-py/.venv` and install Python packages       |
| `npm run dev:api` / `npm run dev:web`  | Start the API (port 4000) / the website (port 3000)          |
| `npm run db:up` · `npm run db:migrate` | Start PostgreSQL · apply migrations                          |
| `npm run sync`                         | Import / refresh the catalog                                 |
| `npm run make-admin -- <email>`        | Give an account the ADMIN role                               |
| `npm test`                             | 39 API unit tests (pytest)                                   |
| `npm run test:int`                     | 17 API integration tests on the `streamsphere_test` database |
| `npm run lint` · `npm run format`      | ESLint + Ruff · Prettier + Ruff format                       |
| `npm run typecheck` · `npm run build`  | TypeScript check · production build of the website           |
| `npm run bench`                        | Load test of the running API                                 |

---

## 🗂️ Project structure

```text
StreamSphere/
├─ apps/
│  ├─ api-py/                 Python FastAPI back end
│  │  ├─ app/
│  │  │  ├─ main.py           app factory: middleware, routers, nightly scheduler
│  │  │  ├─ config.py         settings from .env
│  │  │  ├─ models.py         12 SQLAlchemy models
│  │  │  ├─ security.py       bcrypt, JWT, current_user / admin_user
│  │  │  ├─ firebase.py       Google ID-token verification
│  │  │  ├─ catalog.py        search, title detail, home feed
│  │  │  ├─ routers/          auth · catalog · me · watchlist · admin
│  │  │  └─ sync/             TMDB · TVmaze · OMDb importers, SyncService, CLI
│  │  ├─ alembic/             migrations (0001 baseline, 0002 imdbId)
│  │  ├─ tests/               pytest unit + integration tests
│  │  └─ run.mjs              runs Python from npm on any OS
│  ├─ web/                    Next.js front end
│  │  ├─ app/                 pages: /, /search, /title/[id], /watchlist, /profile, /onboarding, /admin, /login, /register
│  │  ├─ components/          Header, Hero, TitleCard, WatchlistButton, Footer, TeamFlipCard, …
│  │  └─ lib/                 API clients, Firebase, platform logos
│  └─ api/                    previous NestJS API (kept for comparison, ADR 0010)
├─ docs/                      SRS, HLD, LLD, ADRs, API docs, project guide PDF
├─ bench/                     load test
├─ .github/workflows/         CI (Python + web jobs)
└─ docker-compose.yml         PostgreSQL 16
```

---

## 🔌 API

Base URL `http://localhost:4000/api/v1` · interactive docs at **`/api/docs`** (Swagger, hidden in production) · errors look like `{"statusCode": 404, "message": "Title not found", "error": "Not Found"}`.

| Method             | Path                                    | Access   | Purpose                                                                            |
| ------------------ | --------------------------------------- | -------- | ---------------------------------------------------------------------------------- |
| `POST`             | `/auth/register` · `/auth/login`        | Public   | Create an account / sign in; returns `{ token, user }`                             |
| `POST`             | `/auth/google`                          | Public   | Exchange a Google ID token for a StreamSphere token                                |
| `GET`              | `/providers` · `/genres`                | Public   | OTT platforms · genres                                                             |
| `GET`              | `/search`                               | Public*  | `q`, `type`, `lang`, `genre`, `year`, `providers`, `mine`, `sort`, `page`, `limit` |
| `GET`              | `/titles/{id}`                          | Public*  | Details, offers, cast, similar titles, my watchlist status                         |
| `GET`              | `/feed/home`                            | Public*  | Home page rows                                                                     |
| `GET`              | `/me`                                   | 🔒 User  | Profile, preferences, subscriptions                                                |
| `PATCH` · `PUT`    | `/me/preferences` · `/me/subscriptions` | 🔒 User  | Save languages and genres · my platforms                                           |
| `DELETE`           | `/me`                                   | 🔒 User  | Delete my account and all its data                                                 |
| `GET`              | `/reviews`                              | –        | Public reviews, average rating and number of accounts                              |
| `PUT` · `DELETE`   | `/reviews` · `/reviews/:id`             | 🔒 User  | Save my review · remove it (admins: any)                                           |
| `GET` · `POST`     | `/watchlist`                            | 🔒 User  | List · add or update                                                               |
| `PATCH` · `DELETE` | `/watchlist/{titleId}`                  | 🔒 User  | Change status · remove                                                             |
| `POST`             | `/admin/sync`                           | 🛡️ Admin | Start a catalog sync (202)                                                         |
| `GET`              | `/admin/sync-logs` · `/admin/stats`     | 🛡️ Admin | Sync history · counts                                                              |

<sub>* Public, but personalised when a token is sent. Full reference: [docs/api/v1](docs/api/v1/README.md).</sub>

---

## 🔐 Security

| Risk                      | Protection                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------- |
| Password theft            | bcrypt salted hashes (cost 10); passwords never stored or logged                      |
| Forged or stolen sessions | Signed JWT (7 days); Google tokens checked for signature, audience, issuer and expiry |
| Unauthorised access       | `current_user` (401) and `admin_user` (403, role read from the database)              |
| Brute force               | Rate limits: 100 requests/min per IP, 10/min on sign-in routes                        |
| Injection                 | Pydantic validation; SQLAlchemy bound parameters; `LIKE` wildcards escaped            |
| Browser attacks           | CORS limited to the website; CSP, HSTS, X-Frame-Options and other security headers    |
| Account takeover          | Linking Google to an existing email removes the old unverified password               |
| Data leaks                | `/me` never returns password hashes or Google ids; secrets only in git-ignored `.env` |
| Vulnerable packages       | `pip-audit` and `npm audit` in CI                                                     |

---

## ✅ Quality

- **56 automated tests** (pytest): 39 unit tests (settings, passwords, tokens, Google token verification, TVmaze and OMDb mapping) and 17 integration tests against a real PostgreSQL database (auth, Google account linking, search, titles, feed, watchlist and history, admin, rate limits, input limits, security headers).
- **CI on every pull request** ([ci.yml](.github/workflows/ci.yml)):
  - `API (Python)`: Ruff lint, format check, pytest with a Postgres service, pip-audit.
  - `Web`: ESLint, Prettier, TypeScript, npm audit, production build.
- **Git workflow**: `feature/*` → pull request + review → `develop` (staging) → `main` (production). Nobody pushes directly to `main` or `develop`; commits follow [Conventional Commits](https://www.conventionalcommits.org/).

---

## 👥 Team

**Python Tech Squad**

<table>
  <tr>
    <td align="center" width="20%"><a href="https://github.com/Priyanshu-Gupta-9165"><img src="https://github.com/Priyanshu-Gupta-9165.png?size=120" width="80" alt=""><br><b>Priyanshu Gupta</b></a><br><sub>🟢 Team lead · Lead developer</sub></td>
    <td align="center" width="20%"><a href="https://github.com/renial2004"><img src="https://github.com/renial2004.png?size=120" width="80" alt=""><br><b>Renial David Louis</b></a><br><sub>Team member</sub></td>
    <td align="center" width="20%"><a href="https://github.com/ash009-kon"><img src="https://github.com/ash009-kon.png?size=120" width="80" alt=""><br><b>Ashwini Konkeri</b></a><br><sub>Team member</sub></td>
    <td align="center" width="20%"><a href="https://github.com/Abhay-Coffin"><img src="https://github.com/Abhay-Coffin.png?size=120" width="80" alt=""><br><b>Abhay Sharma</b></a><br><sub>Team member</sub></td>
    <td align="center" width="20%"><a href="https://github.com/waghmodepradnya"><img src="https://github.com/waghmodepradnya.png?size=120" width="80" alt=""><br><b>Pradnya Waghmode</b></a><br><sub>Team member</sub></td>
  </tr>
</table>

---

## 📚 Documentation

| Document                                                     | Contents                                                                                                |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| [SRS](docs/SRS.md) · [HLD](docs/HLD.md) · [LLD](docs/LLD.md) | Requirements · high-level design · low-level design                                                     |
| [ADRs](docs/adr)                                             | 10 architecture decisions, e.g. [0010 Python FastAPI back end](docs/adr/0010-python-fastapi-backend.md) |
| [API v1](docs/api/v1/README.md)                              | Endpoint reference and OpenAPI file                                                                     |
| [API README](apps/api-py/README.md)                          | Back-end details, tests and environment                                                                 |
| [ENV-CONTRACTS.md](ENV-CONTRACTS.md)                         | Every environment variable                                                                              |
| [DEPLOY.md](docs/DEPLOY.md)                                  | Free hosting on Neon, Render and Vercel, step by step                                                   |
| [CONTRIBUTING.md](CONTRIBUTING.md)                           | Branches, commits and pull requests                                                                     |

---

## 🧰 Troubleshooting

<details>
<summary>Show common problems and fixes</summary>

| Problem                         | Fix                                                                                          |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| Pages show errors or empty rows | Start Docker Desktop, then `npm run db:up` and `npm run dev:api`                             |
| `Python environment not found`  | Run `npm run setup:api` once                                                                 |
| `Connect call failed … 5432`    | PostgreSQL is stopped: `docker compose up -d`                                                |
| No movies in search             | Add `OMDB_API_KEY` (and `TMDB_API_KEY`) to `apps/api-py/.env`, restart the API, search again |
| TMDB times out on Jio           | Keep `TMDB_BASE_URL=https://api.tmdb.org/3`; some ISPs block `api.themoviedb.org`            |
| Port 3000 or 4000 in use        | Another copy is running; close it                                                            |
| Google popup fails              | Allow pop-ups for localhost; the web and API Firebase settings must use the same project     |
| Admin page says “Admins only”   | `npm run make-admin -- you@example.com`, then sign in again                                  |

</details>

---

## 🙏 Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data by JustWatch. TV data from [TVmaze](https://www.tvmaze.com) (CC BY-SA). Movie data from [OMDb](https://www.omdbapi.com).

## 📄 License

[MIT](LICENSE) © Python Tech Squad

<p align="center"><sub>Built with 💚 in India by <b>Python Tech Squad</b></sub></p>
