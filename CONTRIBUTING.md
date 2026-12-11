# Contributing to StreamSphere

## Branching (see ADR-0008)

| Branch                   | Purpose                               | Created from | Merges into           |
| ------------------------ | ------------------------------------- | ------------ | --------------------- |
| `main`                   | Production releases (tagged `vX.Y.Z`) | —            | —                     |
| `develop`                | Integration                           | `main`       | `main` via release PR |
| `feature/<issue>-<slug>` | New feature                           | `develop`    | `develop`             |
| `fix/<issue>-<slug>`     | Bug fix                               | `develop`    | `develop`             |
| `hotfix/<slug>`          | Urgent prod fix                       | `main`       | `main` and `develop`  |
| `docs/…`, `chore/…`      | Docs, tooling                         | `develop`    | `develop`             |

Rules:

- **Never push directly to `main` or `develop`.** Everything goes through a Pull Request.
- A PR needs **green CI and at least 1 approving review**.
- Squash-merge, then **delete the branch**.
- One issue per branch; keep PRs small (< ~400 changed lines where possible).

```bash
git switch develop && git pull
git switch -c feature/12-watchlist-alerts
# …work, commit…
git push -u origin feature/12-watchlist-alerts   # then open a PR into develop
```

## Commit messages — Conventional Commits

`<type>(<scope>): <summary>` — types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `chore`, `ci`.
Example: `feat(watchlist): add status filter`. Reference the issue in the body: `Closes #12`.

## Coding standards

- TypeScript `strict`; no `any` without a comment explaining why.
- Lint and format must pass: `npm run lint`, `npm run format:check`.
- API: one Nest module per feature; validate every input with `class-validator` DTOs; never return `passwordHash`.
- Database changes only through Prisma migrations (`npm run db:migrate`), committed with the PR.
- Web: server components by default; `'use client'` only for interactivity.
- Every new endpoint needs an integration test; every non-trivial function a unit test.
- Architecture changes need an ADR in `docs/adr/`.
- Never commit secrets; use `.env` (git-ignored) and `.env.example`.

## Code review checklist

- [ ] Solves the linked issue; scope is focused
- [ ] Tests added/updated and passing
- [ ] Input validated, auth/permissions correct, no secrets or PII in logs
- [ ] No N+1 queries or unbounded lists on hot paths
- [ ] Docs updated (API docs, ADR, README) where behaviour changed

## API versioning

The API is served under `/api/v1`. Breaking changes require `/api/v2` and new docs in `docs/api/v2/`; v1 stays supported for at least one release. Non-breaking additions are recorded in `docs/api/CHANGELOG.md`.

## Branch protection (repo admin, one-time)

Settings → Branches → add rules for `main` and `develop`: require a pull request, 1 approval, status check **CI**, and disallow force pushes. Settings → General → enable "Automatically delete head branches".
