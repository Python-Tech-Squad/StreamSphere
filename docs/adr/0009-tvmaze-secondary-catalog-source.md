# ADR-0009: TVMaze as a secondary, keyless catalog source

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The catalog is empty until someone configures a TMDB key (ADR-0004). We reviewed the video APIs in the [public-apis](https://github.com/public-apis/public-apis) list:

| API                | Key    | Fit                                                                              |
| ------------------ | ------ | -------------------------------------------------------------------------------- |
| TMDb               | yes    | Primary source (ADR-0004)                                                        |
| Watchmode          | yes    | Streaming availability; free tier small — future option                          |
| OMDb / IMDb-API    | yes    | Extra ratings only                                                               |
| Trakt, Simkl, TVDB | yes    | Metadata overlaps TMDB                                                           |
| **TVMaze**         | **no** | TV series, streaming service (web channel), official site, cast, images, ratings |

## Decision

Add TVMaze as a second source, controlled by `CATALOG_SOURCES` (default `tmdb,tvmaze`):

- Import series whose web channel is global or Indian (Netflix, Prime Video, JioHotstar, SonyLIV, ZEE5…), ranked by TVMaze weight with a boost for Indian languages, capped by `TVMAZE_LIMIT`.
- Availability = the show's web channel as a subscription offer; "Watch now" = the show's official site.
- Schema: `tmdbId` becomes optional and `tvmazeId` is added on Title, Person and Provider.
- De-duplication: series and providers are matched by name (+ premiere year for series) across sources; TMDB data wins when both exist.
- Attribution: TVMaze data is CC BY-SA; the site footer credits it.

## Consequences

- The app works out of the box with no API key.
  − TVMaze covers series only, not movies.
  − Availability is the original streaming service, not verified per region or including rent/buy offers.
  − Name-based matching can miss renamed shows, leaving occasional duplicates.
  **Revisit when:** we need movie coverage without TMDB, or accurate per-region availability → evaluate Watchmode.
