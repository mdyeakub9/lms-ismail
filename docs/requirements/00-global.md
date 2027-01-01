# 00 — Global requirements (apply to every part)

## Product

### REQ-GLB-001: Four portals and five roles

- **Status:** approved
- **Source:** owner, 2026-12-18

The system has a public website, an Admin portal, an Instructor portal and a Student portal. Roles: Super Admin, Admin, Instructor (course manager), Student, and Guest (not logged in).

**Acceptance criteria**
- [ ] Each logged-in user has exactly one role.
- [ ] Each portal only lets in the roles that belong to it (Admin portal: Super Admin, Admin; Instructor portal: Instructor; Student portal: Student).

### REQ-GLB-002: Every part is a separate app

- **Status:** approved
- **Source:** owner, 2026-12-18 ("prottekta part alada alada, kono mixture na")

Landing, Admin, Instructor, Student and API are separate apps in `apps/`, each with its own build, deploy and subdomain. They never import each other's code.

**Acceptance criteria**
- [ ] CI fails if any file in one app imports from another app.
- [ ] Frontend apps contain no database, Redis or server-secret code.
- [ ] Each app can be built and deployed without the others.

### REQ-GLB-003: Hosting on Hetzner

- **Status:** approved
- **Source:** owner, 2026-12-18

Production runs on Hetzner Cloud (servers, Load Balancer, Firewall, private network, Object Storage, Storage Box for backups) with Cloudflare in front. PostgreSQL and Redis are self-run on Hetzner servers inside the private network.

**Acceptance criteria**
- [ ] All production services run on Hetzner; public traffic passes through Cloudflare.
- [ ] Files (PDF, assignments) are stored in Hetzner Object Storage, not on app servers. Uploaded pictures are the exception: they are kept small, on our own server (owner, 2027-01-01; REQ-API-070).

### REQ-GLB-004: Course videos are YouTube unlisted

- **Status:** approved
- **Source:** owner, 2026-12-18

Course videos are uploaded to YouTube as **unlisted**. Our servers never host or stream video files. See also REQ-GLB-SEC-008.

**Acceptance criteria**
- [ ] A lesson stores only the YouTube video ID.
- [ ] Videos play through the `youtube-nocookie.com` embed player.
- [ ] The video ID is never shown in public pages, page source or API responses to anyone except a logged-in student enrolled in that course (and the instructors of its subject / admins).

### REQ-GLB-005: Technology

- **Status:** approved
- **Source:** owner, 2026-12-18 (React + Node.js); details from plan doc

Frontend in React + TypeScript (Next.js for landing, Vite for portals). Backend in Node.js 22 + Express + TypeScript, PostgreSQL, Redis. Monorepo with pnpm + Turborepo.

### REQ-GLB-006: Every change through a GitHub pull request

- **Status:** approved
- **Source:** owner, 2026-12-18

No direct pushes to `main`. Every change is a PR that passes CI. Feature PRs list the REQ IDs they implement.

**Acceptance criteria**
- [ ] `main` is protected (see README "One-time GitHub setup").
- [ ] CI rejects a `feat:`/`fix:` PR without a REQ ID.

### REQ-GLB-007: Many students at once

- **Status:** approved
- **Source:** owner, 2026-12-18 ("hajar hajar student")

The system must stay fast with thousands of active students. The API is stateless and scales by adding servers behind the load balancer.

**Acceptance criteria**
- [ ] No user session data in API process memory.
- [ ] Every list endpoint is paginated.
- [ ] Before launch, a load test with the target concurrent users passes (target number: see REQ-GLB-008).

### REQ-GLB-008: Expected peak concurrent users

- **Status:** draft (waiting for owner)
- **Source:** plan doc open question

Peak number of students online at the same time: _to be decided by owner_.

### REQ-GLB-009: Language of the interface

- **Status:** approved
- **Source:** owner, 2026-12-18 ("language english"); plan doc open question

All portals and the public website are in English.

**Acceptance criteria**
- [ ] Every screen text is in English.
- [ ] In each frontend app, screen text is kept in one messages file (not spread through the code), so another language can be added later without rewriting screens.

### REQ-GLB-010: One shared look for the portals

- **Status:** approved
- **Source:** owner, 2026-12-24, 2026-12-25 and 2027-01-01; [docs/features/0004-portal-redesign.md](../features/0004-portal-redesign.md), [docs/features/0013-portal-look-and-dashboard.md](../features/0013-portal-look-and-dashboard.md), [docs/features/0024-compact-look-settings-logo.md](../features/0024-compact-look-settings-logo.md)

The portals share one look: simple and modern, in the tone of current SaaS products. A redesign changes how a screen looks, never what it can do, who can see it or what data it shows.

**Acceptance criteria**
- [ ] Buttons, status badges, fields, messages, tabs, icons and the colour and type settings live in `packages/ui` and are used by the portals. `packages/ui` stays presentational: no API calls and no app logic.
- [ ] Brand green `#0B7355`, saffron `#F4B740` only for things that wait for someone, and the Geist font.
- [ ] The side menu lies on a light grey ground: one short list without groups, with the pages that are needed less often under "Settings". The page is a white sheet beside it. Cards have a thin line around them, not a heavy shadow.
- [ ] The font is served from the portal's own origin. The security headers of REQ-GLB-SEC-002 are not loosened.
- [ ] Text contrast is at least 4.5:1, buttons are at least 44 px high on touch screens and at least 30 px with a mouse, keyboard focus is always visible, and every icon-only button has a text label for screen readers.
- [ ] Every screen works at phone width (360 px); only wide tables scroll sideways, inside their own box.
- [ ] On a computer the logo, the menu and the person's name stay where they are, and only the content of the white sheet scrolls. On a phone the page scrolls as usual, the Admin and Instructor menu opens with a menu button at the top, and the Student portal keeps its bar at the bottom (REQ-STU-018).
- [ ] Scrollbars are thin and show only while the mouse is over the part that scrolls. Touch screens keep their own.
- [ ] Compact: small gaps, and table rows of about 48 px, so that more fits on a screen.
- [ ] A list with more than one page has page numbers below it, with "previous" and "next" and which rows are shown ("1–25 of 81").
- [ ] The logo is an eight-pointed star with an open book and the name "QawmianDakhil" as one word. The portals show it in the menu, on the login pages and in the browser tab; the public website uses the same mark.

### REQ-GLB-011: Modals for actions, toasts for messages

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0008-modals-and-toasts.md](../features/0008-modals-and-toasts.md)

In the Admin, Instructor and Student portals, an action opens in a modal and its result is shown as a toast. This changes only where things are shown, not what they do.

**Acceptance criteria**
- [ ] Forms that add or change one thing, and every question that asks for confirmation, open in a modal. Pages that are one whole task stay pages: login and password pages, the course builder, the CSV import and the student's payment page.
- [ ] The modal comes in a normal and a full-page size. On a phone it uses the width of the screen.
- [ ] The keyboard focus moves into the modal, stays there, and returns to the button that opened it. Esc and a close button close it. A click beside it does not, so typed text is not lost by accident.
- [ ] The result of an action is a toast. A success toast goes away by itself, but not while the pointer or the focus is on it. An error toast stays until it is closed or the next result comes. Both are read out by screen readers.
- [ ] An error of a form in a modal is shown inside the modal, which stays open with what was typed.
- [ ] These stay in the page: a page that could not be loaded, notes about a lasting state (such as "waiting for review"), lists of wrong lines, and recovery codes.
- [ ] Modal and toast live in `packages/ui` and get their texts from the portal (REQ-GLB-009, REQ-GLB-010).

## Security (all mandatory, none may be skipped)

Every `REQ-GLB-SEC-*` requirement is **approved and non-negotiable** (owner, 2026-12-18: "security maintain korar joto layer ace sob maintain korba backend e"). No feature may ship by skipping, delaying or weakening one. Every backend PR fills the security checklist in the PR template.

No system can be guaranteed unhackable forever; these layers together make an attack very hard and make any problem visible fast.

### REQ-GLB-SEC-001: Network and server

- **Status:** approved
- [ ] Cloudflare in front: WAF, DDoS and bot protection; HTTPS only; HSTS.
- [ ] Hetzner Firewall: port 443 open only to Cloudflare IP ranges; nothing else public.
- [ ] SSH: key only, password login and root login disabled, allowed only from named IPs.
- [ ] PostgreSQL and Redis listen only on the Hetzner private network, never a public IP.
- [ ] fail2ban and automatic security updates on every server.

### REQ-GLB-SEC-002: HTTP headers and CORS

- **Status:** approved
- [ ] Helmet on the API: CSP, HSTS, X-Frame-Options/frame-ancestors, nosniff, Referrer-Policy; `X-Powered-By` removed.
- [ ] Frontends send the same security headers.
- [ ] CORS allows only our own exact origins, never `*`.

### REQ-GLB-SEC-003: Rate limiting and lockout

- **Status:** approved
- [ ] Redis-backed rate limits on all API routes.
- [ ] Strict limits on login, OTP, password reset and registration.
- [ ] Account lockout (with time-based unlock) after repeated wrong passwords.

### REQ-GLB-SEC-004: Authentication

- **Status:** approved
- [ ] Passwords hashed with argon2id.
- [ ] Short-lived access token (15 minutes); refresh token in an httpOnly, Secure, SameSite cookie, rotated on use, with reuse detection that revokes the session family.
- [ ] Email verification; single-use, short-lived password reset tokens.
- [ ] TOTP two-factor authentication available to every role and optional for all of them: each user switches it on or off for their own account (owner's decision, 2027-01-01, feature discussion 0022).
- [ ] Limit on how many devices a student can be logged in on at once.

### REQ-GLB-SEC-005: Authorization

- **Status:** approved
- [ ] Every API route checks role (RBAC) **and** ownership of the record (no IDOR): an instructor only touches the subjects an admin added them to, a student only sees their own data.
- [ ] Record IDs are UUIDs, never sequential numbers.
- [ ] Deny by default: a route without an explicit permission rule is rejected.

### REQ-GLB-SEC-006: Input validation and output safety

- **Status:** approved
- [ ] Every request body, param and query validated with Zod; unknown fields rejected.
- [ ] Database access only through Prisma / parameterized queries; no string-built SQL.
- [ ] Rich text sanitized with DOMPurify on the server; `dangerouslySetInnerHTML` banned in frontends.
- [ ] CSRF protection on cookie-authenticated state-changing requests.
- [ ] Small request body limits; generic error responses with no stack traces.

### REQ-GLB-SEC-007: File uploads

- **Status:** approved
- [ ] Type (by content, not just extension) and size checked.
- [ ] Files renamed on store; stored in a private place, which is a Hetzner Object Storage bucket, or for pictures a private folder on our own server (owner, 2027-01-01); access only through short-lived signed URLs.
- [ ] Malware scan before a file is made available.

### REQ-GLB-SEC-008: Video and content protection

- **Status:** approved
- [ ] YouTube video ID returned by the API only after login + enrollment check.
- [ ] Watermark overlay with the student's name/phone on the player.
- [ ] Known limit (accepted by owner): anyone who extracts an unlisted link can share it; YouTube cannot fully prevent this. Moving to a paid video host later stays possible.

### REQ-GLB-SEC-009: Data protection

- **Status:** approved
- [ ] Database reachable only from the private network; app uses a least-privilege DB user.
- [ ] Sensitive personal data encrypted at rest.
- [ ] Daily encrypted backup to Hetzner Storage Box plus one off-site copy; restore tested regularly.
- [ ] Soft delete (`deleted_at`) for user and course data.

### REQ-GLB-SEC-010: Secrets

- **Status:** approved
- [ ] No secret ever in git (`.env` ignored; CI secret scan blocks leaks).
- [ ] Production secrets in a secret store on the server, not in images or code.
- [ ] Keys and tokens can be rotated without code changes.

### REQ-GLB-SEC-011: Dependencies and code scanning

- **Status:** approved
- [ ] Lockfile committed; CI installs with `--frozen-lockfile`.
- [ ] CI fails on high/critical `pnpm audit` findings, on dependency review, on CodeQL findings and on leaked secrets.
- [ ] Dependabot keeps dependencies and GitHub Actions updated.

### REQ-GLB-SEC-012: Logging and monitoring

- **Status:** approved
- [ ] Audit log for every admin and instructor action (who, what, when, from where).
- [ ] Errors reported to Sentry (or equivalent) without personal data or secrets.
- [ ] Alerts on suspicious logins and repeated failures.

### REQ-GLB-SEC-013: Security review process

- **Status:** approved
- [ ] Every backend PR fills the security checklist in the PR template.
- [ ] A separate security review at the end of every build phase.
- [ ] Before launch: OWASP Top 10 review and, if possible, a penetration test.
