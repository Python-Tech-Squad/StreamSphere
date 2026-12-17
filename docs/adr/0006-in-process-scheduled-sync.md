# ADR-0006: In-process scheduled sync; queue and workers later if needed

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The catalog must be refreshed from TMDB daily. A full run is a few thousand HTTP calls.

## Decision

Run the sync inside the API process with `@nestjs/schedule` (nightly cron at 03:00) plus an admin trigger and a CLI (`npm run sync`). Concurrency is limited in-process; runs are recorded in `SyncLog`.

## Consequences

- No Redis or worker deployment for the MVP.
  − A long sync shares CPU with API traffic; the "already running" guard only works for a single instance.
  **Revisit when:** sync exceeds ~30 min, we run more than one API instance, or we add alerts/email fan-out → introduce a queue (BullMQ on Redis) and a separate worker process.
