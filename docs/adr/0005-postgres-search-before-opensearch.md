# ADR-0005: Search in PostgreSQL first; OpenSearch later if needed

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Search needs title matching plus filters (platform, language, genre, type). Catalog size for the MVP is ~10k titles.

## Decision

Implement search with PostgreSQL queries via Prisma (case-insensitive match + indexed filters). Keep search behind `CatalogService.search()` so the engine can be swapped.

## Consequences

- No extra infrastructure to run.
  − No typo tolerance or relevance ranking.
  **Revisit when:** p99 search latency > 300 ms in the benchmark (`npm run bench`), catalog > 100k titles, or typo-tolerant search becomes a requirement → introduce OpenSearch, indexed by the sync job.
