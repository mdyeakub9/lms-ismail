# apps/api

Backend (Node.js + Express + TypeScript), deployed alone at `api.<domain>`. The only part of the system that may touch the database, Redis or secrets.

- Follows: `docs/requirements/00-global.md` (all `REQ-GLB-SEC-*` are mandatory on every route) and `docs/requirements/05-api.md` (`REQ-API-*`).
- Code lives in `src/modules/<name>/` (routes, controller, service, repository, schema, tests). A module is used by other modules **only through its `index.ts`**; CI fails otherwise.
- Every route: validate input with Zod, check authentication, check role AND ownership (no IDOR), return generic errors.
- Never log secrets, tokens, passwords or full request bodies.
- Every new route needs tests, including at least one "not allowed" test.
- Never import from `apps/*` (frontends). Shared types go to `packages/shared`.
- Root `CLAUDE.md` rules apply on top of this file.
