# 01 — Landing page (apps/landing)

Also read [00-global.md](00-global.md): every `REQ-GLB` and `REQ-GLB-SEC` requirement applies here.

REQ-LND-001 to 007 are one-line `draft` items copied from the plan doc. **A draft may not be built.** They are detailed and approved as REQ-LND-008 to 015 below.

### REQ-LND-001: Hero section

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-LND-002: Course list with filter

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-LND-003: Course details page (syllabus, instructor, price)

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-LND-004: Notices

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-LND-005: About and contact pages

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-LND-006: Login and registration entry

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-LND-007: SEO meta tags and sitemap

- **Status:** draft
- **Source:** plan doc, 2026-12-18

## Public website (REQ-LND-008 to 015)

`approved` together. These detail the drafts REQ-LND-001 to 007. API rules: REQ-API-032.

### REQ-LND-008: Home page

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] Shows the published site name, headline, subtitle and button (it leads to student registration), the 6 newest published courses, the 3 newest published notices, the about text and the contact details. An empty part is left out.
- [ ] Before the first publish, neutral built-in texts are shown.
- [ ] A published change is visible within 2 minutes. If the API cannot be reached, the website still opens and shows no internal error.

### REQ-LND-009: Course list

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] Published courses, 12 per page, newest first, with title, summary, instructor name and number of lessons.
- [ ] Search by part of the title. (Categories do not exist yet.)

### REQ-LND-010: Course details page

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] Title, summary, description, instructor name, and the section and lesson titles in order.
- [ ] No video, no lesson notes, and a clear message that lessons open after enrollment. The enroll button leads to the Student portal.
- [ ] The price is added with payments (feature 0007).
- [ ] A course that is not published answers with a "not found" page.

### REQ-LND-011: Notices

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] List of published notices, 10 per page, newest first, and a page for each notice.
- [ ] A draft or deleted notice answers with a "not found" page.

### REQ-LND-012: About and contact pages

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] The published about text, and the published email, phone and address (email and phone are links).

### REQ-LND-013: Login and registration entry

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] "Log in" and "Register" on every page lead to the Student portal. The website itself has no login form and handles no password.

### REQ-LND-014: Search engines

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] Each page has its own title and description, taken from the published texts, the course or the notice.
- [ ] `sitemap.xml` lists the pages, published courses and published notices; `robots.txt` points to it.

### REQ-LND-015: Look and security of the website

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] The colours, font and accessibility rules of the approved design (feature 0004); works at phone width (360 px).
- [ ] Same security headers as the portals (REQ-GLB-SEC-002), with a strict Content-Security-Policy: scripts only from our own origin or with a one-time nonce. Fonts come from our own origin.
- [ ] No cookies, no tracking, and no secret in the app. Texts are always shown as plain text, never as HTML.

### REQ-LND-016: Home page from sections

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0009-website-builder.md](../features/0009-website-builder.md)

**Acceptance criteria**
- [ ] The home page shows the published sections in the admin's order, each with its background, and the chosen colour theme on every page. This replaces the fixed order of REQ-LND-008; its other rules stay.
- [ ] A section without anything to show (no published course, no notice, no about text, no contact detail) is left out.
- [ ] The menu shows only the page links the admin switched on, and only for pages that have content.
- [ ] Every theme and background keeps text readable (contrast of at least 4.5 to 1) and works at 360 px width. The security headers do not change.
