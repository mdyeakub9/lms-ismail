# 0001: Monorepo with fully separate apps

- **Status:** accepted
- **Date:** 2026-12-18
- **Requirement:** REQ-GLB-002

## Context

The owner wants every part (landing, admin, instructor, student, backend) kept apart with no mixing, while all work, requirements and discussions stay in one place.

## Decision

One GitHub repo (pnpm workspaces + Turborepo) with five apps in `apps/` and three small shared packages in `packages/`. Each app builds and deploys alone to its own subdomain. `dependency-cruiser` runs in CI and fails the PR when an app imports another app, a frontend imports server-only libraries, a package imports an app, or an API module reaches into another module without going through its `index.ts`.

## Consequences

- One place for code, requirements, features and decisions.
- Mixing is blocked by a machine check, not just by discipline.
- The Admin app can be locked behind extra access control (e.g. Cloudflare Access) without touching the others.
- Shared code must be deliberately moved to `packages/`, which keeps it small.
