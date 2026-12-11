# ADR-0002: TypeScript monorepo with NestJS API and Next.js web

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Small team, one product, need SEO-friendly title pages and a structured API.

## Decision

- npm workspaces monorepo: `apps/api` (NestJS 11) and `apps/web` (Next.js 16, App Router, Tailwind 4).
- TypeScript everywhere; one language for API, web and tooling.
- Modular monolith: one deployable API with feature modules (auth, users, catalog, watchlist, sync).

## Consequences

- Shared types and tooling, single CI pipeline, fast onboarding.
- Next.js server rendering gives indexable title pages.
  − One API process does everything; split modules into services only when load demands it.

## Note (2026-12-10)

NestJS 12 is ESM-only, which breaks the CommonJS build and Jest. We stay on the latest NestJS 11 (≥ 11.2.12, free of known advisories) and will move to 12 together with an ESM/Vitest migration in a separate ADR.
