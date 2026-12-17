# ADR-0008: Git branching model and review policy

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Several developers work on different features at the same time.

## Decision

- `main`: production-ready, tagged releases only.
- `develop`: integration branch.
- `feature/<issue#>-<slug>`, `fix/<issue#>-<slug>`, `docs/...`, `chore/...` branch from `develop`.
- `hotfix/<slug>` branches from `main`, merged back into both.
- No direct pushes to `main` or `develop`; changes land via Pull Requests with ≥1 approving review and green CI.
- Squash-merge; delete the branch after merging.

## Consequences

- Parallel work without conflicts on shared branches; every change reviewed and tested.
  − Requires branch protection rules on GitHub (see CONTRIBUTING.md).
