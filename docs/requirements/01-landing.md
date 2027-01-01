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
- [ ] Published courses, 12 per page, newest first, with title, summary, instructor names (shortened when there are more than two) and number of lessons.
- [ ] Search by part of the title. (Categories do not exist yet.)

### REQ-LND-010: Course details page

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] Title, summary, description, and the subjects in order, each with the names of its instructors and its section and lesson titles (REQ-API-092). A course with one subject shows its sections directly.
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

### REQ-LND-017: Landing page for Dakhil 2027 students

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0011-dakhil-landing-page.md](../features/0011-dakhil-landing-page.md)

For now the website addresses only students of the Dakhil exam 2027. Where this design differs from the colours, font and layouts of REQ-LND-015 and REQ-ADM-032, this requirement applies to the website.

**Acceptance criteria**
- [ ] The ready-made home page says in the banner that it is for Dakhil 2027 students, and lists all their subjects in groups.
- [ ] The banner shows a real photo (Darul Uloom Deoband). No drawings of people or buildings are used.
- [ ] The page has a section with pictures of the Student portal (lesson page, progress, payment, phone), made with example data and hidden from screen readers.
- [ ] Course cards show photos. The photographers are named on the page where the licence asks for it.
- [ ] The ready-made page makes no claim that is not true today: no numbers of students, results or opinions.
- [ ] Every text of the page can be changed in the website builder (REQ-ADM-033). The page works at 360 px width, and text has a contrast of at least 4.5 to 1 in every colour theme.

### REQ-LND-018: Review videos

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0016-review-videos.md](../features/0016-review-videos.md)

**Acceptance criteria**
- [ ] The review videos section shows a card for each video: its picture, a play button, the name and the detail. On a phone the cards are in a row that scrolls sideways inside its own box.
- [ ] A click opens the video in a window on the same page, with the `youtube-nocookie.com` player. Esc and a close button close it and stop the video.
- [ ] Before the click the page loads nothing from YouTube. The pictures come from our own origin. This is the only exception to "no cookies" in REQ-LND-015, and only for a visitor who plays a video.
- [ ] The Content-Security-Policy allows frames only from `https://www.youtube-nocookie.com`. Nothing else in the security headers changes.
- [ ] The section is left out while it has no video. The ready-made page (REQ-LND-017) has the section without videos.

### REQ-LND-019: Our services, real photos and Islamic patterns

- **Status:** approved
- **Source:** owner, 2026-12-31; [docs/features/0021-services-and-patterns.md](../features/0021-services-and-patterns.md)

**Acceptance criteria**
- [ ] The ready-made page (REQ-LND-017) opens with a banner that names the Dakhil registration and the Dakhil-2027 course, beside three real photos in the shape of an arch. This replaces the full-width photo there; that layout can still be chosen.
- [ ] The section after it shows the services: the Dakhil registration and the Dakhil-2027 course as cards with a photo, a text, points and a button, and a part for taking both together.
- [ ] A section can have a geometric Islamic pattern in its background: stars, rosettes, petals or arches, in the colours of the theme. The ready-made page uses all four. Patterns are decoration: hidden from screen readers, and text on them keeps a contrast of at least 4.5 to 1.
- [ ] The call to action can have a photo. All photos are real. The photographers are named on the page where the licence asks for it.
- [ ] On a phone the buttons of the banner stay at the bottom of the screen once the banner is scrolled away.
- [ ] The page shows no price, payment number, number of students, result or opinion that the owner has not given.

### REQ-LND-020: Home, Services, Team and Contact us

- **Status:** approved
- **Source:** owner, 2027-01-01; [docs/features/0023-website-pages.md](../features/0023-website-pages.md)

**Acceptance criteria**
- [ ] The menu of a new website shows Home, Services, Team and Contact us, in this order. The other page links (courses, notices, about) can still be switched on by the admin. Home is always in the menu; the other links follow REQ-LND-016: a page without content has no link and answers "not found".
- [ ] Services page: the services section of the published home page, followed by its sections with subjects, steps, questions and call to action, in the admin's order. Nothing has to be written twice.
- [ ] Team page: an optional text and a card for each member with name, role and text. A card shows the photo of the member, or the first letters of the name when there is none (owner, 2027-01-01: "team member der image dewa jabe").
- [ ] Contact us page: the contact page of REQ-LND-012 under this name.
- [ ] The banner of the ready-made page has two buttons: "Buy our course" leads to the courses, and "Register for Dakhil with us" leads to the services page. A button that leads to the services opens that page.
- [ ] On a phone the page links and "Log in" are behind a menu button (hamburger) in the header; "Register" stays visible. The menu closes after a choice and with Esc, and works with a keyboard and a screen reader (owner, 2027-01-01: "mobile view te hamber ger use koro navigation er jonno").
- [ ] No person, phone number or address is made up. All pages work at 360 px width and are in `sitemap.xml`.

### REQ-LND-070: Own cover pictures on the website

- **Status:** approved
- **Source:** owner, 2026-12-25 ("course er tumbnail upload ta missing lagtece"); [docs/features/0015-course-cover-picture.md](../features/0015-course-cover-picture.md)

**Acceptance criteria**
- [ ] Course cards and the course page show the course's own picture when it has one, otherwise the photo of REQ-LND-017.
- [ ] The Content-Security-Policy allows pictures only from the website itself and from the address of our own pictures (REQ-API-070). The other security headers do not change.
