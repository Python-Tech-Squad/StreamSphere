# ADR-0010: Python + FastAPI backend

- **Status:** Accepted
- **Date:** 2026-12-17
- **Supersedes:** the backend part of ADR-0002 (NestJS) and the ORM part of ADR-0003 (Prisma)

## Context

The project must use Python for the backend. The first API was written in NestJS (TypeScript) with Prisma.
The website (Next.js) and the PostgreSQL database work well and should not change.

## Decision

Rewrite the API in **Python with FastAPI**, in `apps/api-py`, keeping the same URLs (`/api/v1/...`), the same JSON
and the same database tables, so the website needed no changes.

| Concern         | Before (NestJS)           | Now (Python)                                      |
| --------------- | ------------------------- | ------------------------------------------------- |
| Web framework   | NestJS 11                 | FastAPI + Uvicorn                                 |
| Validation      | class-validator DTOs      | Pydantic v2 models                                |
| ORM             | Prisma 5                  | SQLAlchemy 2.0 (async, asyncpg)                   |
| Migrations      | Prisma Migrate            | Alembic (baseline `0001` = the Prisma schema)     |
| Passwords       | bcryptjs                  | bcrypt (existing hashes still work)               |
| Login tokens    | @nestjs/jwt               | PyJWT (HS256, same claims; old tokens stay valid) |
| Google sign-in  | node:crypto + Google keys | PyJWT RS256 + Google keys                         |
| Rate limits     | @nestjs/throttler         | slowapi (100/min, 10/min on sign-in)              |
| Nightly sync    | @nestjs/schedule          | APScheduler (03:00)                               |
| HTTP clients    | fetch                     | httpx                                             |
| Security header | helmet                    | middleware with the same headers                  |
| Tests           | Jest + supertest          | pytest + httpx                                    |

Not chosen: **python-jose** (barely maintained, past security issues) and **Passlib** (unmaintained, breaks with
current bcrypt). **Redis** is postponed: at this size PostgreSQL plus the in-memory caches are enough, and Redis
would be one more service to run; it becomes useful when several API servers share rate limits and caches.

## Consequences

- Every endpoint was checked against the old API: same status codes and same JSON for 60 requests.
- Existing data, user passwords and login cookies keep working.
- `apps/api` (NestJS) is kept until the switch is merged, then removed.
