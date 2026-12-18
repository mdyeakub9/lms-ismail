# apps/student

Student portal, deployed alone at `app.<domain>`.

- Follows: `docs/requirements/00-global.md` and `docs/requirements/04-student.md` (REQ IDs `REQ-STU-*`).
- Build only what an **approved** `REQ-STU-*` requirement asks for. If none covers the task, stop and propose a feature discussion in `docs/features/`.
- May import only from `@lms/shared`, `@lms/ui` and npm packages. Never import from another folder under `apps/`.
- Talks to the backend only over HTTP (`api` subdomain). No database drivers, no secrets in this app: everything here is shipped to the browser.
- Root `CLAUDE.md` rules apply on top of this file.
