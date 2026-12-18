# apps/admin

Admin portal, deployed alone at `admin.<domain>`.

- Follows: `docs/requirements/00-global.md` and `docs/requirements/02-admin.md` (REQ IDs `REQ-ADM-*`).
- Build only what an **approved** `REQ-ADM-*` requirement asks for. If none covers the task, stop and propose a feature discussion in `docs/features/`.
- May import only from `@lms/shared`, `@lms/ui` and npm packages. Never import from another folder under `apps/`.
- Talks to the backend only over HTTP (`api` subdomain). No database drivers, no secrets in this app: everything here is shipped to the browser.
- Root `CLAUDE.md` rules apply on top of this file.
