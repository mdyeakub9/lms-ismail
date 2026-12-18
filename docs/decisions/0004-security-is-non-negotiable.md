# 0004: Security layers are non-negotiable

- **Status:** accepted
- **Date:** 2026-12-18
- **Requirement:** REQ-GLB-SEC-001 … REQ-GLB-SEC-013

## Context

The owner asked that every security layer is kept strictly, especially on the backend, so the system does not get hacked.

## Decision

All `REQ-GLB-SEC-*` requirements are approved and mandatory. They are enforced by: the root and per-app `CLAUDE.md`, the PR template security checklist, ESLint security rules, import boundary checks, `pnpm audit`, dependency review, CodeQL, gitleaks secret scanning, a security review at the end of every phase, and an OWASP Top 10 review plus penetration test before launch.

## Consequences

- Features may take a little longer; that trade-off is accepted.
- No PR may disable a check or skip a layer to ship faster. Changing this decision needs a new ADR from the owner.
