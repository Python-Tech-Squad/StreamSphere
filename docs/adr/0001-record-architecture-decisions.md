# ADR-0001: Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Technology choices need to be traceable so new contributors know _why_, not just _what_.

## Decision

Every significant technical decision gets a short ADR in `docs/adr/`, numbered sequentially, using `0000-template.md`. ADRs are immutable once accepted; changing a decision means a new ADR that supersedes the old one.

## Consequences

Small writing overhead per decision; reviewers can reject PRs that change architecture without an ADR.
