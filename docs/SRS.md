# Software Requirements Specification — StreamSphere v0.1

## 1. Purpose and scope

StreamSphere is a web app that lets users search and browse movies and series across OTT platforms available in India, see where each title can be watched, keep one watchlist, and get a feed tailored to the services they pay for. It **does not stream content**; it links out to the provider.

## 2. Users

| Role  | Description                                        |
| ----- | -------------------------------------------------- |
| Guest | Search, browse, view title pages                   |
| User  | Guest + watchlist, preferences, "my services" feed |
| Admin | User + catalog sync control and stats              |

## 3. Functional requirements

| ID   | Requirement                                                                                                     | Priority | Release |
| ---- | --------------------------------------------------------------------------------------------------------------- | -------- | ------- |
| FR1  | Register and log in with email and password                                                                     | Must     | v0.1    |
| FR2  | Onboarding: choose subscribed services, languages, genres                                                       | Must     | v0.1    |
| FR3  | Search titles by name                                                                                           | Must     | v0.1    |
| FR4  | Filter by platform, language, genre, release year, type; sort by popularity, rating, newest; "only my services" | Must     | v0.1    |
| FR5  | Title page: synopsis, cast and crew, rating, trailer, availability grouped by stream/free/rent/buy              | Must     | v0.1    |
| FR6  | "Watch now" link to the provider's watch page                                                                   | Must     | v0.1    |
| FR7  | Home feed: trending, new arrivals, on my services, top rated                                                    | Must     | v0.1    |
| FR8  | Watchlist with statuses Want / Watching / Watched                                                               | Must     | v0.1    |
| FR9  | Daily catalog sync from TMDB plus admin-triggered sync                                                          | Must     | v0.1    |
| FR10 | Admin: sync logs and stats                                                                                      | Must     | v0.1    |
| FR11 | Alerts when a watchlist title arrives on or leaves a service                                                    | Should   | v0.2    |
| FR12 | Subscription optimizer (keep / pause recommendations)                                                           | Should   | v0.2    |
| FR13 | Personalized recommendations                                                                                    | Should   | v0.2    |
| FR14 | Google sign-in                                                                                                  | Could    | v0.2    |
| FR15 | Shared family watchlist                                                                                         | Could    | v0.3    |
| FR16 | Natural-language search                                                                                         | Could    | v0.3    |

## 4. Non-functional requirements

| ID                   | Requirement                                                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR1 Performance     | Search p99 < 300 ms, title API p99 < 200 ms, home feed p99 < 400 ms at 50 concurrent connections (see `bench/`)                                 |
| NFR2 Availability    | 99.5% monthly                                                                                                                                   |
| NFR3 Security        | OWASP Top 10; bcrypt passwords; mandatory strong JWT secret; rate limiting (100/min, auth 10/min); `npm audit` clean on production dependencies |
| NFR4 Privacy         | India DPDP Act; users can delete their account and data                                                                                         |
| NFR5 Usability       | Mobile-first responsive; WCAG 2.1 AA                                                                                                            |
| NFR6 Data freshness  | Availability refreshed at least every 24 h                                                                                                      |
| NFR7 Maintainability | TypeScript strict; lint clean; unit + integration tests in CI                                                                                   |

## 5. Constraints

- Catalog data only from TMDB (see ADR-0004); attribution required. Commercial use needs a licence.
- No playback; no access to users' provider accounts.

## 6. Acceptance criteria (samples)

- FR3: searching "kantara" returns the title with its platforms within NFR1 limits.
- FR8: adding a title shows it under "Want to watch"; changing status moves it between tabs.
- FR9: a sync run creates a `SyncLog` row with status SUCCESS and item count.
