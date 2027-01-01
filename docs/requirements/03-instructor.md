# 03 — Instructor portal (apps/instructor)

Also read [00-global.md](00-global.md): every `REQ-GLB` and `REQ-GLB-SEC` requirement applies here.

REQ-INS-001 to 007 are one-line `draft` items copied from the plan doc. **A draft may not be built.** The Phase 3 part of REQ-INS-001 and REQ-INS-002 is detailed and approved as REQ-INS-008 to 014 below; the rest stays draft until a later `req:` PR.

### REQ-INS-001: Course builder (sections, lessons, drag-and-drop order)

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-INS-002: Add YouTube video ID to a lesson; upload PDF resources

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-INS-003: Quiz builder

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-INS-004: Assignments and grading

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-INS-005: Progress of own students

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-INS-006: Q&A / comment replies

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-INS-007: Course announcements

- **Status:** draft
- **Source:** plan doc, 2026-12-18

## Phase 3: course management (REQ-INS-008 to 014)

All of these are `approved` together. Details and choices: [docs/features/0003-course-management-phase-3.md](../features/0003-course-management-phase-3.md). The API rules for them are REQ-API-019 to 022 in [05-api.md](05-api.md). The portal only hides what the API already refuses; every rule is checked on the server. Numbers marked *(setting)* can be changed through configuration.

### REQ-INS-008: Instructor portal login screens

- **Status:** approved
- **Source:** REQ-API-002 ("login screens come in later phases"), docs/features/0002 "Known limit"

The same screens and rules as the Admin portal (REQ-ADM-012), for the `instructor` portal.

**Acceptance criteria**
- [ ] Login page: email + password, always for the `instructor` portal. Any failure shows one generic message.
- [ ] Second step, only if the user has 2FA on: 6-digit code from the authenticator app, or a recovery code. Without 2FA the password alone logs in.
- [ ] Account page: switch 2FA on (shows the QR code and the secret, asks for a code, then shows the 10 recovery codes once with a clear "save these now" message) or off (needs password and a code). The QR code is drawn in the browser.
- [ ] "Forgot password" page, the `/reset-password` page from the reset email, and the `/set-password` page from the invitation email (REQ-API-017).
- [ ] "Change password" page (needs the current password). "Log out" and "Log out on all devices".
- [ ] The access token is kept only in memory (never in localStorage or sessionStorage). Reloading the page uses the refresh cookie; if that fails, the login page is shown.
- [ ] After 30 minutes without activity the portal logs out by itself.
- [ ] Only INSTRUCTOR accounts can get in (the API refuses other roles).

### REQ-INS-009: Instructor portal security headers

- **Status:** approved
- **Source:** REQ-GLB-SEC-002 ("frontends send the same security headers")

**Acceptance criteria**
- [ ] Same headers as REQ-ADM-013: strict Content-Security-Policy (scripts only from our own origin, API calls only to the API origin, no inline scripts), `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy: no-referrer`, HSTS.
- [ ] The only allowed frame source is `https://www.youtube-nocookie.com` (for the video preview).
- [ ] No `dangerouslySetInnerHTML` anywhere (lint rule). The built files contain no secret.

### REQ-INS-010: My courses (Phase 3 part of REQ-INS-001)

- **Status:** approved
- **Source:** REQ-INS-001

**Acceptance criteria**
- [ ] Home page lists only the courses in which the instructor has a subject (REQ-ADM-092), newest change first, 25 per page, with title, status (draft, published, unpublished), own subjects, number of lessons and last change date.
- [ ] Filter by status.
- [ ] An instructor cannot create a course; admins do (REQ-ADM-090).

### REQ-INS-011: Course builder: sections and lessons (Phase 3 part of REQ-INS-001)

- **Status:** approved
- **Source:** REQ-INS-001 ("course builder (sections, lessons, drag-and-drop order)")

**Acceptance criteria**
- [ ] Course page shows the course details (read only) and, for each own subject, its sections in order, each with its lessons in order.
- [ ] Add, rename and delete a section (title 1 to 150 characters). Deleting a section that still has lessons asks for confirmation and deletes its lessons too.
- [ ] Add, edit and delete a lesson: title (1 to 150 characters), YouTube video, notes (plain text, up to 5,000).
- [ ] Change the order of sections, and of lessons inside a section, by drag-and-drop. Up/down buttons do the same for keyboard users.
- [ ] A lesson can be moved to another section of the same subject.
- [ ] At most 30 sections and 300 lessons per subject *(setting)*.
- [ ] Text the instructor typed is always shown as plain text (line breaks kept), never as HTML.

### REQ-INS-012: YouTube video on a lesson (Phase 3 part of REQ-INS-002)

- **Status:** approved
- **Source:** REQ-INS-002, REQ-GLB-004

**Acceptance criteria**
- [ ] The instructor pastes a YouTube link (`youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/embed/…`, `youtube.com/shorts/…`, `youtube-nocookie.com/embed/…`) or the bare 11-character video ID. Anything else is refused with a clear message.
- [ ] Only the video ID is stored (REQ-GLB-004).
- [ ] The lesson page shows a preview with the `youtube-nocookie.com` embed player.
- [ ] A lesson may be saved without a video; the builder marks it "no video yet".
- [ ] PDF resources (second half of REQ-INS-002) are **not** in Phase 3.

### REQ-INS-013: Submit a course for review

- **Status:** dropped (owner, 2026-12-30; replaced by REQ-ADM-091 as soon as those are built)
- **Source:** plan doc phase 3 ("publish/approve"), REQ-ADM-004

**Acceptance criteria**
- [ ] A draft, sent-back or unpublished course can be submitted for review when it has at least one section, at least one lesson, and every lesson has a video. Otherwise the page lists what is missing.
- [ ] While waiting for review, the course and its sections and lessons cannot be changed. The instructor can cancel the submission (back to draft).
- [ ] When an admin sends a course back or unpublishes it, the instructor sees the reason on the course page.
- [ ] A published course stays published while the instructor edits it; each change is live at once and is in the audit log.

### REQ-INS-014: Delete a course

- **Status:** dropped (owner, 2026-12-30; replaced by REQ-ADM-091 as soon as those are built)
- **Source:** REQ-INS-001, REQ-GLB-SEC-009 (soft delete)

**Acceptance criteria**
- [ ] An instructor can delete a course only if it was never published. It asks for confirmation.
- [ ] Delete is a soft delete (`deleted_at`); a deleted course is gone from every list and cannot be opened.

## Subjects of an instructor (REQ-INS-090 to 091)

`approved` together with REQ-API-090 to 093, REQ-ADM-090 to 092 and REQ-STU-090. Details: [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md).

### REQ-INS-090: Work in the own subjects

- **Status:** approved
- **Source:** owner, 2026-12-30 ("admin course create korbe and subject create korbe shekhane instructor ke invite korbe tokhon instructor sey course e video dite parbe", "ekadhik instructor o thakte pare"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

**Acceptance criteria**
- [ ] An instructor adds and changes sections, lessons, videos and notes (REQ-INS-011, 012) only in the subjects an admin added them to. Other subjects of the course are shown by name only.
- [ ] The instructor cannot change the course details, the subjects, the price or the status, and cannot invite anyone.
- [ ] Changes in a published course are live at once; the page says so.
- [ ] With no subject yet, the home page says that an admin has to add one.

### REQ-INS-091: Several instructors in one subject

- **Status:** approved
- **Source:** owner, 2026-12-30 ("admin course create korbe and subject create korbe shekhane instructor ke invite korbe tokhon instructor sey course e video dite parbe", "ekadhik instructor o thakte pare"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

**Acceptance criteria**
- [ ] All instructors of a subject have the same rights in it and see each other's names, never the email.
- [ ] When someone else changed the order or deleted something in between, the change is refused with a clear message and the page loads the newest state. Nothing is overwritten silently in the order of sections and lessons.

## Portal redesign (REQ-INS-015)

### REQ-INS-015: Instructor portal in the shared look

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0004-portal-redesign.md](../features/0004-portal-redesign.md); cover photos and course page: owner, 2026-12-25

All Instructor portal screens use the look of REQ-GLB-010. Every rule in REQ-INS-008 to 014 still applies.

**Acceptance criteria**
- [ ] The same side menu and login layout as the Admin portal (REQ-ADM-023).
- [ ] "My courses" shows cards with a cover photo, title, status, number of lessons and last change date, with the status filter as tabs. The cover is picked by the portal; nothing is uploaded or stored.
- [ ] The course page opens with the cover photo, title, status, number of sections and lessons, and last change date. Every page with cover photos names the photographers.
- [ ] The course builder uses icon buttons on sections and lessons. Drag-and-drop and the up/down buttons both stay.
- [ ] The course builder lists the lessons that have no video yet.
- [ ] Every action that asks for confirmation today still does.

## Course cover picture (REQ-INS-070)

Details: [docs/features/0015-course-cover-picture.md](../features/0015-course-cover-picture.md).

### REQ-INS-070: Own cover pictures in the Instructor portal

- **Status:** approved
- **Source:** owner, 2026-12-25 ("course er tumbnail upload ta missing lagtece")

This replaces "nothing is uploaded or stored" in REQ-INS-015.

**Acceptance criteria**
- [ ] "My courses" and the course page show the course's own picture when it has one, otherwise the photo of REQ-INS-015. Instructors cannot change it.
- [ ] Photographers are named only for the portal's own photos. When a picture cannot be loaded, a plain cover is shown.
- [ ] The Content-Security-Policy allows pictures only from the portal itself and from the address of our own pictures (REQ-API-070) (REQ-GLB-SEC-002).
