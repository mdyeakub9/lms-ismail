# 03 — Instructor portal (apps/instructor)

Also read [00-global.md](00-global.md): every `REQ-GLB` and `REQ-GLB-SEC` requirement applies here.

REQ-INS-001 to 007 are one-line `draft` items copied from the plan doc. **A draft may not be built.** The Phase 3 part of REQ-INS-001 and REQ-INS-002 is detailed and approved as REQ-INS-008 to 014 below, and REQ-INS-003, 005, 006 and 007 as REQ-INS-050 to 053; the rest stays draft until a later `req:` PR.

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
- [ ] Second step: 6-digit code from the authenticator app, or a recovery code.
- [ ] First login without 2FA: the page shows the QR code and the secret, asks for a code, then shows the 10 recovery codes once with a clear "save these now" message. The QR code is drawn in the browser.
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
- [ ] Home page lists only the instructor's own courses, newest change first, 25 per page, with title, status (draft, waiting for review, published, sent back, unpublished), number of lessons and last change date.
- [ ] Filter by status.
- [ ] "New course" form: title (3 to 150 characters), short summary (up to 300), description (plain text, up to 5,000). A new course starts as **draft**.
- [ ] An instructor can have at most 50 courses *(setting)*.

### REQ-INS-011: Course builder: sections and lessons (Phase 3 part of REQ-INS-001)

- **Status:** approved
- **Source:** REQ-INS-001 ("course builder (sections, lessons, drag-and-drop order)")

**Acceptance criteria**
- [ ] Course page shows the course details (editable) and its sections in order, each with its lessons in order.
- [ ] Add, rename and delete a section (title 1 to 150 characters). Deleting a section that still has lessons asks for confirmation and deletes its lessons too.
- [ ] Add, edit and delete a lesson: title (1 to 150 characters), YouTube video, notes (plain text, up to 5,000).
- [ ] Change the order of sections, and of lessons inside a section, by drag-and-drop. Up/down buttons do the same for keyboard users.
- [ ] A lesson can be moved to another section of the same course.
- [ ] At most 30 sections and 300 lessons per course *(setting)*.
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

- **Status:** approved
- **Source:** plan doc phase 3 ("publish/approve"), REQ-ADM-004

**Acceptance criteria**
- [ ] A draft, sent-back or unpublished course can be submitted for review when it has at least one section, at least one lesson, and every lesson has a video. Otherwise the page lists what is missing.
- [ ] While waiting for review, the course and its sections and lessons cannot be changed. The instructor can cancel the submission (back to draft).
- [ ] When an admin sends a course back or unpublishes it, the instructor sees the reason on the course page.
- [ ] A published course stays published while the instructor edits it; each change is live at once and is in the audit log.

### REQ-INS-014: Delete a course

- **Status:** approved
- **Source:** REQ-INS-001, REQ-GLB-SEC-009 (soft delete)

**Acceptance criteria**
- [ ] An instructor can delete a course only if it was never published. It asks for confirmation.
- [ ] Delete is a soft delete (`deleted_at`); a deleted course is gone from every list and cannot be opened.

## Portal redesign (REQ-INS-015)

### REQ-INS-015: Instructor portal in the shared look

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0004-portal-redesign.md](../features/0004-portal-redesign.md); cover photos and course page: owner, 2026-12-25

All Instructor portal screens use the look of REQ-GLB-010. Every rule in REQ-INS-008 to 014 still applies.

**Acceptance criteria**
- [ ] The same side menu and login layout as the Admin portal (REQ-ADM-023).
- [ ] "My courses" shows cards with a cover photo, title, status, number of lessons and last change date, with the status filter as tabs. The cover is picked by the portal; nothing is uploaded or stored.
- [ ] The course page opens with the cover photo, title, status, number of sections and lessons, last change date and the submit button. Every page with cover photos names the photographers.
- [ ] The course builder uses icon buttons on sections and lessons. Drag-and-drop and the up/down buttons both stay.
- [ ] The course builder lists what is still missing before the course can be submitted (the same checks as today).
- [ ] Every action that asks for confirmation today still does.

## Quizzes, students, questions and announcements (REQ-INS-050 to 053)

All of these are `approved` together with REQ-API-050 to 054. Details and choices: [docs/features/0012-learning-tools.md](../features/0012-learning-tools.md).

### REQ-INS-050: Quiz builder (REQ-INS-003)

- **Status:** approved
- **Source:** REQ-INS-003; owner, 2026-12-25

**Acceptance criteria**
- [ ] From the course page the instructor opens the quizzes of the course, sees them by section, and adds, changes and deletes a quiz: title (1 to 150 characters), section, pass mark (1 to 100 percent), optional time limit (1 to 300 minutes), optional number of tries (1 to 20).
- [ ] A quiz page with its questions in order: add, change, delete and move a question. A question has a text (up to 1,000 characters), 2 to 6 choices (up to 300 each), exactly one marked as right, and an optional explanation (up to 1,000).
- [ ] A new quiz is closed. "Open" shows it to the enrolled students and needs at least one question; "Close" hides it again. The last question of an open quiz cannot be deleted.
- [ ] The page says that a change counts for new tries only.
- [ ] Delete asks for confirmation.

### REQ-INS-051: Students and quiz results (REQ-INS-005)

- **Status:** approved
- **Source:** REQ-INS-005; owner, 2026-12-25

**Acceptance criteria**
- [ ] From the course page the instructor opens the list of enrolled students, 25 per page, with search by name: name, enrollment date, lessons completed out of all, date of the last completed lesson, and quizzes passed out of all open ones.
- [ ] The quiz page lists the results: student, best score, passed or not, number of tries, date of the last try.
- [ ] The email address of a student is not shown.

### REQ-INS-052: Answer questions (REQ-INS-006)

- **Status:** approved
- **Source:** REQ-INS-006; owner, 2026-12-25

**Acceptance criteria**
- [ ] A "Questions" page in the menu lists the questions from all own courses, 25 per page, those waiting for an answer first, with a filter for waiting ones. Each shows student name, course, lesson, text, date and replies.
- [ ] The instructor can reply (up to 2,000 characters) and delete a question after a confirmation.

### REQ-INS-053: Course announcements (REQ-INS-007)

- **Status:** approved
- **Source:** REQ-INS-007; owner, 2026-12-25

**Acceptance criteria**
- [ ] From the course page the instructor opens the announcements of the course, newest first, 25 per page, and adds, changes and deletes one: title (1 to 150 characters) and text (up to 5,000, plain text).
- [ ] The form says that all enrolled students see it at once. Delete asks for confirmation.
