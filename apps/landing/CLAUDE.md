# apps/landing

Public website (Next.js), deployed alone at `www.<domain>`.

- Follows: `docs/requirements/00-global.md` and `docs/requirements/01-landing.md` (REQ IDs `REQ-LND-*`).
- Build only what an **approved** `REQ-LND-*` requirement asks for. If none covers the task, stop and propose a feature discussion in `docs/features/`.
- May import only from `@lms/shared`, `@lms/ui` and npm packages. Never import from another folder under `apps/`.
- Talks to the backend only over HTTP. No database access and no secrets here, even in server components.
- Root `CLAUDE.md` rules apply on top of this file.
