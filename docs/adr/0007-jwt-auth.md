# ADR-0007: Stateless JWT authentication

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Web and future mobile clients need to authenticate against the API.

## Decision

Email + password (bcrypt), HS256 JWT valid 7 days, sent as `Authorization: Bearer`. `JWT_SECRET` (32+ chars) is mandatory; the API refuses to start without it. Admin rights are re-checked against the database on every admin request.

## Consequences

- Simple, no session store.
  − Tokens cannot be revoked before expiry; the web app currently stores the token in a JS-readable cookie (XSS exposure). Planned: short-lived access token + httpOnly refresh cookie.
