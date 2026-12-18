# apps/instructor

Instructor portal, deployed alone at `teach.<domain>`.

- Follows: `docs/requirements/00-global.md` and `docs/requirements/03-instructor.md` (REQ IDs `REQ-INS-*`).
- Build only what an **approved** `REQ-INS-*` requirement asks for. If none covers the task, stop and propose a feature discussion in `docs/features/`.
- May import only from `@lms/shared`, `@lms/ui` and npm packages. Never import from another folder under `apps/`.
- Talks to the backend only over HTTP (`api` subdomain). No database drivers, no secrets in this app: everything here is shipped to the browser.
- Root `CLAUDE.md` rules apply on top of this file.
