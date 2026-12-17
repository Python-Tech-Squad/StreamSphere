# ADR-0003: PostgreSQL with Prisma ORM

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Data is relational (titles ↔ providers ↔ users ↔ watchlists) and needs constraints and transactions.

## Decision

PostgreSQL 16 as the single source of truth; Prisma for schema, migrations and type-safe queries.

## Consequences

- Referential integrity, migrations in git, generated types.
  − Prisma adds a query engine binary; complex SQL may need `$queryRaw`.
