# ADR-0004: TMDB as the catalog and availability source

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

OTT platforms (Netflix, Prime, Hotstar…) do not offer public catalog APIs. Scraping violates their terms.

## Decision

Use the TMDB API (metadata + watch providers, availability data supplied by JustWatch) for region `IN`. Deep-link users to the TMDB/JustWatch watch page. Show the required TMDB attribution.

## Consequences

- Free, legal, broad coverage including Indian regional platforms.
  − TMDB's free tier is non-commercial: a **commercial launch requires a TMDB commercial licence or JustWatch partner data** (supersede this ADR then).
  − No per-platform deep links; availability can lag by up to a day.
