# 05 — Backend API (apps/api)

Also read [00-global.md](00-global.md): every `REQ-GLB-SEC` requirement applies to every route.

### REQ-API-001: Health check

- **Status:** approved
- **Source:** Phase 0 setup, 2026-12-18

`GET /health` tells the load balancer the API process is alive.

**Acceptance criteria**
- [x] Returns `200 {"status":"ok"}`.
- [x] Reveals no version, hostname, dependency or environment details.

### REQ-API-002: Auth module (Phase 1)

- **Status:** approved
- **Source:** plan doc, 2026-12-18; details in [docs/features/0001-auth-phase-1.md](../features/0001-auth-phase-1.md)

Register, login, 2FA, refresh token, roles, permissions and rate limits, as required by REQ-GLB-SEC-003, 004 and 005. Phase 1 is backend only (API endpoints and tests). Login and register screens in the portals come in later phases. The detailed rules are REQ-API-006 to REQ-API-015 below.

**Acceptance criteria**
- [ ] REQ-API-006 to REQ-API-015 are all met.

### REQ-API-003: Data model

- **Status:** draft (the Phase 1, 2, 3 and 4 parts are approved as REQ-API-007, 017, 019 and 023)
- **Source:** plan doc, 2026-12-18

Main tables: users, roles, permissions, user_sessions, audit_logs; student and instructor profiles; courses, categories, sections, lessons, lesson_resources; enrollments, lesson_progress; quizzes, questions, options, quiz_attempts, answers; assignments, submissions, grades; payments, invoices, coupons; certificates, notices, notifications. Indexes on all foreign keys and search columns; soft delete.

### REQ-API-004: Payments

- **Status:** draft (waiting for owner)
- **Source:** plan doc open question

Are courses paid, free, or both? Which gateway (SSLCommerz, bKash, other)?

### REQ-API-005: School features

- **Status:** draft (waiting for owner)
- **Source:** plan doc open question

Are batch, class, section, attendance and result sheet needed?

## Phase 1: authentication and core security (REQ-API-006 to 015)

All of these are `approved` together with REQ-API-002. Numbers marked *(setting)* can be changed later through configuration without a code change.

### REQ-API-006: Core security layer on every route

- **Status:** approved
- **Source:** REQ-GLB-SEC-002, 003, 005, 006; plan doc 2026-12-18

**Acceptance criteria**
- [ ] Helmet headers, no `X-Powered-By`, CORS only for the configured exact origins (already from Phase 0, kept).
- [ ] Every route is rate limited per client IP, counted in Redis so all API servers share the count. Default 300 requests per minute *(setting)*.
- [ ] The real client IP is read only from Cloudflare / the load balancer, according to a configured list of trusted proxies.
- [ ] Request bodies over 100 KB are rejected. Unknown fields in body, params or query are rejected.
- [ ] Errors are generic JSON (`{"error":"<code>"}`) with no stack trace, SQL or internal message.
- [ ] Deny by default: a route is reachable only if it is declared public or declares which roles may use it. A test fails if any route has neither.
- [ ] App logs never contain passwords, tokens, cookies, TOTP codes, email addresses or full request bodies.

### REQ-API-007: Users, sessions and audit tables

- **Status:** approved
- **Source:** REQ-API-003 (part needed for Phase 1), REQ-GLB-SEC-005, 009

Only the tables Phase 1 needs: users, user_sessions (refresh tokens), one-time tokens (email verification, password reset), two-factor data, audit_logs. The rest of REQ-API-003 stays draft.

**Acceptance criteria**
- [ ] All IDs are UUIDs. Database access only through Prisma.
- [ ] Each user has exactly one role: SUPER_ADMIN, ADMIN, INSTRUCTOR or STUDENT.
- [ ] Users have soft delete (`deleted_at`); a soft-deleted or blocked user cannot log in or refresh.
- [ ] Email is stored lower-case and is unique.
- [ ] Refresh tokens and one-time tokens are stored only as hashes, never in plain form.
- [ ] TOTP secrets are encrypted at rest (AES-256-GCM, key from the environment, rotatable).
- [ ] Indexes on every foreign key and on email.

### REQ-API-008: Student self-registration and email verification

- **Status:** approved
- **Source:** plan doc ("Guest: ভর্তি/রেজিস্ট্রেশন"), REQ-GLB-SEC-004

Anyone can register as a **Student** with name, email and password. Instructor, Admin and Super Admin accounts can never be created by self-registration (they are created by REQ-API-015 now, and by admins in Phase 2).

**Acceptance criteria**
- [ ] `POST /auth/register` creates a STUDENT only; any role field in the request is rejected.
- [ ] Password: at least 10 characters, at most 128, not in a list of common passwords. Hashed with argon2id.
- [ ] The answer is the same whether the email was new or already used (no way to find out who has an account). An existing owner gets an email instead.
- [ ] A verification link is emailed; the token is single-use and expires in 24 hours *(setting)*.
- [ ] A student cannot log in until the email is verified. Verification can be re-sent (rate limited).
- [ ] Registration limited to 5 per hour per IP *(setting)*.

### REQ-API-009: Login, logout and account lockout

- **Status:** approved
- **Source:** REQ-GLB-001, REQ-GLB-SEC-003, 004

**Acceptance criteria**
- [ ] `POST /auth/login` with email, password and the portal being used (`admin`, `instructor` or `student`). A user can only log in to the portal of their role (Admin portal: SUPER_ADMIN, ADMIN; Instructor portal: INSTRUCTOR; Student portal: STUDENT).
- [ ] Wrong email, wrong password, wrong portal, unverified, blocked or locked accounts all get the same generic error and take about the same time to answer.
- [ ] After 5 wrong passwords in a row the account is locked for 15 minutes *(setting)*; the owner gets an email saying so. A correct login resets the count.
- [ ] Login limited to 10 tries per 15 minutes per IP and per email *(setting)*.
- [ ] `POST /auth/logout` ends the current session. `POST /auth/logout-all` ends every session of the user.

### REQ-API-010: Access token, refresh token and sessions

- **Status:** approved
- **Source:** REQ-GLB-SEC-004, REQ-GLB-007

**Acceptance criteria**
- [ ] Access token: signed JWT, valid 15 minutes, sent by the portal in the `Authorization` header. It holds only the user ID, role, session ID and portal.
- [ ] Refresh token: random value in an `httpOnly`, `Secure`, `SameSite=Strict` cookie, valid 30 days *(setting)*, stored in the database only as a hash.
- [ ] `POST /auth/refresh` gives a new access token and a new refresh token; the old one stops working (rotation).
- [ ] If an old, already-used refresh token is sent again, every session in that login family is ended (reuse detection) and an audit entry is written.
- [ ] Refresh and logout (the cookie-based requests) require a CSRF token header that matches a CSRF cookie, and an allowed `Origin`.
- [ ] Changing or resetting the password ends all other sessions.
- [ ] A **student** can be logged in on at most 2 devices at once *(setting)*. Logging in on a 3rd device ends the oldest session.
- [ ] No session data is kept in API process memory.

### REQ-API-011: Password reset and change

- **Status:** approved
- **Source:** REQ-GLB-SEC-003, 004

**Acceptance criteria**
- [ ] `POST /auth/password/forgot` always gives the same answer; if the account exists, a reset link is emailed.
- [ ] Reset token: single-use, valid 30 minutes *(setting)*, stored only as a hash; asking again cancels the older token.
- [ ] `POST /auth/password/reset` sets the new password (same password rules as REQ-API-008) and ends all sessions.
- [ ] `POST /auth/password/change` (logged in) needs the current password.
- [ ] Forgot-password limited to 5 per hour per IP and 3 per hour per email *(setting)*.
- [ ] The user gets an email whenever the password is changed or reset.

### REQ-API-012: Two-factor authentication (TOTP)

- **Status:** approved
- **Source:** REQ-GLB-SEC-004

Works with any authenticator app (Google Authenticator, Microsoft Authenticator, Authy and others).

**Acceptance criteria**
- [ ] 2FA is optional for every role (SUPER_ADMIN, ADMIN, INSTRUCTOR and STUDENT). A user without 2FA gets a session after the password step; login never forces the setup.
- [ ] Setup returns a QR code / secret; 2FA is switched on only after the user enters a correct code.
- [ ] At setup the user gets 10 single-use recovery codes (shown once, stored only as hashes) to use if the phone is lost.
- [ ] Login for a 2FA user is two steps: password, then a 6-digit code (or a recovery code). The first step gives only a short-lived (5 minutes) ticket, not a session.
- [ ] A code cannot be used twice. 2FA code tries are limited to 5 per ticket and 10 per 15 minutes per user *(setting)*.
- [ ] Every user may switch 2FA on or off for their own account only (off needs password and a current code). Accounts that already have 2FA on keep it until their owner switches it off.

### REQ-API-013: Roles, permissions and "who am I"

- **Status:** approved
- **Source:** REQ-GLB-001, REQ-GLB-SEC-005

**Acceptance criteria**
- [ ] A reusable check that every later route uses: must be logged in, must have one of the listed roles, and a hook for the ownership check of the record.
- [ ] Permissions are fixed in code per role in Phase 1 (editable roles/permissions are REQ-ADM-008, later).
- [ ] A user whose role or status changed, or who was blocked or deleted, loses access at the next request (the session is checked, not only the token).
- [ ] `GET /auth/me` returns the logged-in user's own ID, name, email, role and 2FA status, nothing else.

### REQ-API-014: Audit log and alerts for security events

- **Status:** approved
- **Source:** REQ-GLB-SEC-012

**Acceptance criteria**
- [ ] An audit entry (who, what, when, IP, device) for: register, email verified, login success, login failure, lockout, logout, refresh-token reuse, password changed/reset, 2FA on/off, recovery code used, Super Admin created.
- [ ] Audit entries are never changed or deleted by the API.
- [ ] Lockout and refresh-token reuse send an email to the account owner (the first alert step; Sentry and team alerts come in Phase 8).

### REQ-API-015: First Super Admin

- **Status:** approved
- **Source:** REQ-GLB-001

**Acceptance criteria**
- [ ] A command run on the server (not an API route) creates a Super Admin. It refuses if any Super Admin already exists unless told otherwise on purpose.
- [ ] The password is typed in at the prompt, never passed on the command line or stored in a file.
- [ ] The new Super Admin can log in with the password alone and may switch 2FA on afterwards (REQ-API-012).

### Email delivery in Phase 1

Emails (verification, reset, alerts) are sent over SMTP using settings from the environment. Locally they go to a test mailbox (Mailpit in Docker). Which email provider is used in production is decided before launch.

## Phase 2: admin core (REQ-API-016 to 018)

All of these are `approved` together with REQ-ADM-012 to 020. Details and choices: [docs/features/0002-admin-core-phase-2.md](../features/0002-admin-core-phase-2.md). Numbers marked *(setting)* can be changed through configuration.

### REQ-API-016: Admin user-management endpoints

- **Status:** approved
- **Source:** REQ-ADM-014 to 020, REQ-GLB-SEC-005, 006, 012

**Acceptance criteria**
- [ ] Every endpoint is reachable only with an access token from the `admin` portal and the role SUPER_ADMIN or ADMIN; admin-account and audit-log endpoints only with SUPER_ADMIN. Each has a "not allowed" test.
- [ ] Who may act on whom is checked on the server for every request: ADMIN only on STUDENT and INSTRUCTOR accounts; SUPER_ADMIN also on ADMIN accounts; nobody on themselves or on a SUPER_ADMIN. Asking for a user outside these rules answers "not found", the same as a missing user.
- [ ] Lists are paginated (at most 100 per page), sorted on the server, and search with Prisma filters only (no string-built SQL). Responses contain only the fields the screens need (never password hash, TOTP data, tokens or lockout counters).
- [ ] Block ends all of the user's sessions in the same transaction. Unblock also clears a running lockout.
- [ ] Every create, invite, re-send, block, unblock and import writes an audit entry with the acting admin, the target user, IP and device. Reading lists does not.
- [ ] Write endpoints are limited to 60 per minute per admin *(setting)*.

### REQ-API-017: Account invitation and set-password

- **Status:** approved
- **Source:** REQ-ADM-016, REQ-API-011 (same token rules)

**Acceptance criteria**
- [ ] An invited account has no usable password until the invitation is used; it cannot log in or ask for a password reset before that.
- [ ] Invitation token: random, single-use, valid 72 hours *(setting)*, stored only as a hash; re-sending cancels the older token. The link goes to the `/set-password` page of the portal of the account's role.
- [ ] `POST /auth/password/set` (public, rate limited like password reset) takes the token and a new password (rules of REQ-API-008), sets the password and marks the email confirmed. The answer is the same for an unknown, used or expired token.
- [ ] 2FA is optional for invited staff too (REQ-API-012).

### REQ-API-018: CSV student import

- **Status:** approved
- **Source:** REQ-ADM-017, REQ-GLB-SEC-006, 007

**Acceptance criteria**
- [ ] The file is sent as text inside a JSON request with its own body limit of 1 MB; at most 500 data rows *(setting)*.
- [ ] The content must be UTF-8 text with the exact header `name,email`; anything else (binary data, other columns) is refused. Every value is checked with the same Zod rules as the single-add form.
- [ ] The file is parsed in memory and never stored.
- [ ] All rows are checked first; if any row is wrong, nothing is created and the answer lists line numbers and reasons. Otherwise all new students are created in one transaction; existing and repeated emails are skipped and listed.
- [ ] Import is limited to 10 per hour per admin *(setting)*. Invitation emails are sent after the transaction; a failed email does not undo the import and can be re-sent.

## Phase 3: course management (REQ-API-019 to 022)

All of these are `approved` together with REQ-INS-008 to 014 and REQ-ADM-021 to 022. Details and choices: [docs/features/0003-course-management-phase-3.md](../features/0003-course-management-phase-3.md). Numbers marked *(setting)* can be changed through configuration.

### REQ-API-019: Course tables

- **Status:** approved
- **Source:** REQ-API-003 (part needed for Phase 3), REQ-GLB-004, REQ-GLB-SEC-009

**Acceptance criteria**
- [ ] Tables: courses (title, summary, description, status, reason of the last unpublish, first published date), course_sections (course, title, position), lessons (section, title, YouTube video ID, notes, position). UUID IDs, Prisma only.
- [ ] Course status: see REQ-API-090.
- [ ] Soft delete (`deleted_at`) on all three; deleted rows never appear in any answer.
- [ ] The video column holds only a checked 11-character YouTube ID (`[A-Za-z0-9_-]{11}`), never a full link.
- [ ] Indexes on every foreign key and on course status, owner and last change.

### REQ-API-020: Instructor course endpoints

- **Status:** approved
- **Source:** REQ-INS-010 to 014, REQ-GLB-SEC-005, 006, 012

**Acceptance criteria**
- [ ] Reachable only with an access token from the `instructor` portal and the role INSTRUCTOR. Each endpoint has a "not allowed" test (no token, other role, other portal, a subject the instructor is not assigned to).
- [ ] Ownership is checked on the server for every course, section and lesson: a record of another instructor answers "not found", the same as a missing one. A section or lesson ID is accepted only together with the course it belongs to.
- [ ] Read the courses, and create, read, update and delete sections and lessons, with the rules and limits of REQ-INS-010 to 012. Every input is checked with Zod; unknown fields are refused; text is stored as plain text, trimmed.
- [ ] YouTube links are turned into the ID on the server (the hosts and forms listed in REQ-INS-012 only); anything else is refused.
- [ ] Reorder takes the complete list of section IDs (or lesson IDs of one section) in the new order; a list with missing, extra, repeated or foreign IDs is refused. Positions are saved in one transaction.
- [ ] Lists are paginated (at most 100 per page). Every change writes an audit entry (who, which course, what action, IP, device). Reading does not.
- [ ] Writes are limited to 120 per minute per instructor *(setting)*.

### REQ-API-021: Admin course review endpoints

- **Status:** approved
- **Source:** REQ-ADM-021, 022, REQ-GLB-SEC-005, 012

**Acceptance criteria**
- [ ] Reachable only with an access token from the `admin` portal and the role SUPER_ADMIN or ADMIN. Each endpoint has a "not allowed" test.
- [ ] List all courses (paginated, at most 100 per page, search with Prisma filters only) and read one course with its sections and lessons. Answers contain only what the screens need: the instructor's name and ID, never their email or account data.
- [ ] Publish and unpublish: see REQ-API-091. There is no review step.
- [ ] Each action writes an audit entry with the admin, the course, the reason, IP and device. Writes are limited like REQ-API-016.
- [ ] Dashboard counts include draft and published courses.

### REQ-API-022: Video IDs stay private

- **Status:** approved
- **Source:** REQ-GLB-004, REQ-GLB-SEC-008

**Acceptance criteria**
- [ ] The YouTube video ID is returned only to the instructors of the lesson's subject (instructor endpoints) and to admins (admin endpoints). No public or student endpoint returns it in Phase 3.
- [ ] Logs and audit entries never contain the video ID or the instructor's free text (title changes are logged as "course updated", not with the text).

## Subjects in a course and their instructors (REQ-API-090 to 093)

All of these are `approved` together with REQ-INS-090 to 091, REQ-ADM-090 to 092 and REQ-STU-090. Details and choices: [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md). Numbers marked *(setting)* can be changed through configuration.

### REQ-API-090: Subject and instructor tables

- **Status:** approved
- **Source:** owner, 2026-12-30 ("course name is Dhakil-2027 for example and all subject will be under this like, arabic, bangla, ict etc"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

**Acceptance criteria**
- [ ] course_subjects: course, name, position, soft delete (`deleted_at`). UUID IDs, Prisma only, index on course with position. Every section belongs to exactly one subject of its own course.
- [ ] subject_instructors: subject, instructor, the admin who added them, date. At most one row per subject and instructor. A course has no owner any more, but keeps the admin who created it.
- [ ] Course status is one of DRAFT, PUBLISHED, UNPUBLISHED. Courses waiting for review or sent back become DRAFT.
- [ ] The migration gives every existing course one subject with the title of the course (cut to 100 characters) and puts all its sections in it, in the same order. The instructor who owned the course becomes the instructor of that subject. No lesson, enrollment, payment or progress is lost or changed. A test checks the migration on a filled database.
- [ ] Enrollments and payments stay on the course.

### REQ-API-091: Admin endpoints for courses and subjects

- **Status:** approved
- **Source:** owner, 2026-12-30 ("admin course create korbe and subject create korbe shekhane instructor ke invite korbe tokhon instructor sey course e video dite parbe", "ekadhik instructor o thakte pare"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

**Acceptance criteria**
- [ ] Reachable only with an access token from the `admin` portal and the role SUPER_ADMIN or ADMIN. Each endpoint has a "not allowed" test; an instructor is refused.
- [ ] Create, change, publish, unpublish and delete courses, and create, rename, reorder and delete subjects, with the rules and limits of REQ-ADM-090 and 091. Status changes run in a transaction that checks the current status.
- [ ] A subject ID is accepted only together with the course it belongs to. Deleting a subject deletes its sections and lessons in the same transaction.
- [ ] Input checks, reorder, audit and write limits follow REQ-API-016 and 020. Audit entries hold IDs, not the names.

### REQ-API-093: Instructors of a subject

- **Status:** approved
- **Source:** owner, 2026-12-30 ("admin course create korbe and subject create korbe shekhane instructor ke invite korbe tokhon instructor sey course e video dite parbe", "ekadhik instructor o thakte pare"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

**Acceptance criteria**
- [ ] Admin endpoints add and remove an instructor of a subject, with the access rules of REQ-API-091. Adding someone twice changes nothing. A new account, its invitation and the subject are saved in one transaction, or none of them.
- [ ] Every instructor endpoint of REQ-API-020 checks on each request that the instructor is assigned to the subject the section or lesson belongs to. Every other case answers "not found", also another subject of the same course. This replaces "own course" everywhere. Tests cover: not assigned, other subject of the same course, removed, blocked.
- [ ] The video ID (REQ-API-022) is returned only to the instructors of that subject and to admins.
- [ ] An instructor never gets the email of another instructor. Students and the website get only the name.

### REQ-API-092: Student and public answers with subjects

- **Status:** approved
- **Source:** owner, 2026-12-30 ("course name is Dhakil-2027 for example and all subject will be under this like, arabic, bangla, ict etc"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

**Acceptance criteria**
- [ ] The course answer for students and for the website holds the subjects in order with their section and lesson titles, under the access rules of REQ-API-025, 026 and 032. It never contains a video ID or notes.
- [ ] For an enrolled student it also holds the completed and total lessons of each subject and the lesson that "Continue" opens (REQ-STU-090), worked out by the server.
- [ ] A course with 20 subjects and 2,000 lessons is answered with a fixed number of database queries. A test checks this.

## Landing page management (REQ-API-030 to 033)

`approved` together with REQ-ADM-030 to 031 and REQ-LND-008 to 015. Details: [docs/features/0006-landing-management.md](../features/0006-landing-management.md).

### REQ-API-030: Website content and notice tables

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] Website content: one record with a draft and a published version of the texts of REQ-ADM-030, a version number, and when it was last changed and published.
- [ ] Notices: title, text, published date (empty means draft), soft delete (`deleted_at`). UUID IDs, Prisma only, index on the published date.
- [ ] All texts are plain text.

### REQ-API-031: Admin endpoints for the website

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

**Acceptance criteria**
- [ ] Reachable only with an access token from the `admin` portal and the role SUPER_ADMIN or ADMIN. Each endpoint has a "not allowed" test.
- [ ] Read the content (draft and published), save the draft, and publish the draft. Save and publish send the version number they started from; if someone else changed the content in between, the answer is a conflict and nothing is saved.
- [ ] Notices: list (paginated, at most 100 per page), create, read, change, publish, unpublish and delete.
- [ ] Every input is checked with Zod with the limits of REQ-ADM-030 and 031; unknown fields are refused.
- [ ] Every change writes an audit entry (who, what, which notice, IP, device) without the text itself. Writes are limited like REQ-API-016.

### REQ-API-032: Public website endpoints

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

Read-only endpoints under `/public`, no login needed.

**Acceptance criteria**
- [ ] Published website content; before the first publish the answer says there is none. A draft is never returned.
- [ ] Published notices, newest first, paginated (at most 100 per page), and one published notice. A draft or deleted notice answers "not found".
- [ ] Courses with status PUBLISHED, newest first, paginated (at most 100 per page), with search by part of the title; and one published course with its subjects and their section and lesson titles (REQ-API-092). Any other course answers "not found".
- [ ] Answers never contain a video ID, whether a lesson has a video, lesson notes, the instructor's email, or any review data. A test checks this.
- [ ] Rate limited like every route (REQ-API-006). The website's server sends the visitor's address with the requests it does not cache, and the API believes it only if that server is a configured trusted proxy.

### REQ-API-033: Website sections

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0009-website-builder.md](../features/0009-website-builder.md)

**Acceptance criteria**
- [ ] The website content of REQ-API-030 holds the sections and settings of REQ-ADM-032, in the order the admin gave them, with the same draft, publish, version, access, audit and write-limit rules (REQ-API-031).
- [ ] Each section type has its own schema with fixed fields. Unknown types, unknown fields, a second section of a type that can be used once, and content above 30,000 characters in all are refused.
- [ ] The public answer (REQ-API-032) leaves out hidden sections.
- [ ] Texts saved or published before this change are kept: they are read as sections in the order of the old home page.

### REQ-API-034: Website content for the new sections

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0011-dakhil-landing-page.md](../features/0011-dakhil-landing-page.md)

**Acceptance criteria**
- [ ] The section types and the banner text of REQ-ADM-033 have schemas with fixed fields and limits. The rules of REQ-API-033 stay the same.
- [ ] Texts saved or published before this change are kept. A banner with a drawing is read as a banner with the photo.
- [ ] Until an admin publishes, visitors get the ready-made page of REQ-LND-017.

## Dakhil registration (REQ-API-080 to 083)

`approved` together with REQ-ADM-080 to 081 and REQ-STU-080, except REQ-API-082, which waits for the owner. Details and choices: [docs/features/0018-dakhil-registration.md](../features/0018-dakhil-registration.md). These build on the payments of REQ-API-040 to 045, whose rules stay as they are unless a line here says otherwise.

### REQ-API-080: The registration service and what a payment holds

- **Status:** approved
- **Source:** owner, 2026-12-30 ("dhakil registration service", "kew chaile duita eksathew nite pare")

**Acceptance criteria**
- [ ] The registration service has a price (same rules as a course price, REQ-API-040), a short plain-text description, and is open or closed. It starts closed.
- [ ] SUPER_ADMIN and ADMIN can change these; every change has an audit entry, with the old and new price.
- [ ] A payment holds the registration, one published course, or both, and stores the amount of each part. Existing payments stay valid as payments for one course.
- [ ] The database itself refuses a second PENDING payment of the same student for the registration, as it does for a course.

### REQ-API-081: Buying the registration, alone or with a course

- **Status:** approved
- **Source:** owner, 2026-12-30 ("dhakil registration service", "kew chaile duita eksathew nite pare")

**Acceptance criteria**
- [ ] Reachable only with an access token from the `student` portal and the role STUDENT. Each endpoint has a "not allowed" test.
- [ ] The amount is the sum of the current prices on the server. The total the student saw is only compared: if it changed, the answer says so and nothing is stored.
- [ ] Refused when the service is closed or has no price above 0, the student already has a paid registration, a payment for one of the parts is already waiting, or the course part breaks a rule of REQ-API-041. Then nothing of the payment is stored.
- [ ] The limit on sending payments (REQ-API-041) counts these payments too.

### REQ-API-082: Registration details

- **Status:** draft (waiting for owner: which details are asked)
- **Source:** owner, 2026-12-30 ("dhakil registration service", "kew chaile duita eksathew nite pare")

**Acceptance criteria**
- [ ] The student gives the details before paying. The list of details: _to be decided by owner_.
- [ ] The details are encrypted in the database (REQ-GLB-SEC-009) and never appear in logs, audit entries or error messages.
- [ ] A student reads and changes only their own details, and cannot change them once the payment is confirmed. Admins can read them.

### REQ-API-083: Accepting the payment gives everything that was bought

- **Status:** approved
- **Source:** owner, 2026-12-30 ("admin tar payment take accept korbe then se course e access pabe")

**Acceptance criteria**
- [ ] Confirming a payment opens its course and starts its registration in one database transaction. If one part fails, nothing is confirmed.
- [ ] A PENDING, REJECTED or CANCELLED payment gives neither the course nor the registration.
- [ ] Refunding ends both parts in one database transaction: the course as in REQ-API-043, and the registration becomes cancelled. The student can buy it again.
- [ ] A paid registration is IN_PROGRESS until an admin marks it DONE; an admin can set it back to IN_PROGRESS. Each change has an audit entry.
- [ ] List of paid registrations for SUPER_ADMIN and ADMIN only, paginated (at most 100 per page), filtered by status and searched by the student's name or email.
### REQ-API-035: Review videos

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0016-review-videos.md](../features/0016-review-videos.md)

**Acceptance criteria**
- [ ] The website content accepts the section of REQ-ADM-034. A YouTube link is stored as the video ID only; anything else is refused.
- [ ] Saving or publishing a draft with a video that is used in a lesson is refused (REQ-GLB-004).
- [ ] The picture of a review video is loaded by the API as in REQ-API-027. Without a login it is answered only for a video in a visible section of the published page; Admin and Super Admin can also load it for a draft. Everything else answers "not found".

### REQ-API-036: Services, photos and patterns in the website content

- **Status:** approved
- **Source:** owner, 2026-12-31; [docs/features/0021-services-and-patterns.md](../features/0021-services-and-patterns.md)

**Acceptance criteria**
- [ ] The website content accepts what REQ-ADM-035 describes. A photo or pattern that is not on the list, a second services section and unknown fields are refused.
- [ ] Texts saved or published before this change are kept and look as before: no pattern, and no photo in the call to action.

### REQ-API-037: Team and page links in the website content

- **Status:** approved
- **Source:** owner, 2027-01-01; [docs/features/0023-website-pages.md](../features/0023-website-pages.md)

**Acceptance criteria**
- [ ] The website content accepts what REQ-ADM-036 describes, with a fixed length limit for every field. More than 24 members, a member without a name, and unknown fields are refused.
- [ ] Photos of team members are uploaded by SUPER_ADMIN and ADMIN only, with the file rules of REQ-API-070 and 071: content check, malware scan, at most 5 MB and 40 million pixels, the same hourly limit, nothing of the file's extra data kept. At least 200 x 200 pixels. The API stores a new square WebP picture of 480 x 480 under a random name, in the size of REQ-API-070.
- [ ] Visitors get signed links only to the photos of the published team, admins also to those of the draft. A photo ID that the API did not give out is refused.
- [ ] A photo that neither the draft nor the published team uses any more is deleted when that change is saved or published. An uploaded photo that was never saved is deleted after a day, with the next upload, save or publish.
- [ ] Uploading is in the audit log with the ID only.
- [ ] Texts saved or published before this change are kept, with an empty team, and the links to services and team switched on.

## Phase 4: enrollment and student course access (REQ-API-023 to 026)

All of these are `approved` together with REQ-STU-010 to 015 and REQ-ADM-024 to 025. Details and choices: [docs/features/0005-enrollment-student-portal-phase-4.md](../features/0005-enrollment-student-portal-phase-4.md). Numbers marked *(setting)* can be changed through configuration.

### REQ-API-023: Enrollment and progress tables

- **Status:** approved
- **Source:** REQ-API-003 (part needed for Phase 4)

**Acceptance criteria**
- [ ] enrollments: student, course, status (ACTIVE or REMOVED), source (who gave the access: an admin; payments will add its own), the acting admin, enrolled date, removed date. At most one row per student and course.
- [ ] lesson_progress: student, lesson, completed date. At most one row per student and lesson.
- [ ] UUID IDs, Prisma only, an index on every foreign key.

### REQ-API-024: Admin enrollment endpoints

- **Status:** approved
- **Source:** REQ-ADM-024, 025, REQ-GLB-SEC-005, 012

**Acceptance criteria**
- [ ] Reachable only with an access token from the `admin` portal and the role SUPER_ADMIN or ADMIN. Each endpoint has a "not allowed" test.
- [ ] Enroll accepts only an existing STUDENT account and a PUBLISHED course. Enrolling twice changes nothing; enrolling a removed student gives access again.
- [ ] List active enrollments of one student or of one course, paginated (at most 100 per page).
- [ ] Enroll and remove write an audit entry with the admin, the student, the course, IP and device, in the same transaction. Writes are limited like REQ-API-016.
- [ ] Other modules (payments) give and end access only through the public functions of the enrollments module.

### REQ-API-025: Student course endpoints

- **Status:** approved
- **Source:** REQ-STU-012 to 015, REQ-GLB-SEC-005, 006, 008

**Acceptance criteria**
- [ ] Reachable only with an access token from the `student` portal and the role STUDENT. Each endpoint has a "not allowed" test (no token, other role, not enrolled, removed, unpublished course).
- [ ] The student is always taken from the access token, never from the request. A student can never read another student's enrollment or progress.
- [ ] Catalog and course details return only published courses, with the fields of REQ-STU-013. Anything else answers "not found".
- [ ] A lesson is returned, and its progress changed, only when the student has an ACTIVE enrollment in that lesson's course and the course is PUBLISHED. This is checked on every request. Every other case answers "not found".
- [ ] Lists are paginated (at most 100 per page). Progress writes are limited to 120 per minute per student *(setting)*.

### REQ-API-026: Video ID only for enrolled students

- **Status:** approved
- **Source:** REQ-GLB-004, REQ-GLB-SEC-008, REQ-API-022

**Acceptance criteria**
- [ ] Of the student endpoints, only the one that returns a single lesson contains the YouTube video ID and the notes. Catalog, course and list answers never do.
- [ ] That answer is never stored by the browser or a proxy (`Cache-Control: no-store`).
- [ ] Logs and audit entries never contain the video ID.

### REQ-API-027: Lesson pictures

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0010-course-pages.md](../features/0010-course-pages.md)

**Acceptance criteria**
- [ ] An endpoint returns the YouTube picture of one lesson's video as a JPEG, with the same access rule as the lesson itself (REQ-API-026): logged-in student, active enrollment, published course. Everyone else gets the same answer as for a lesson that does not exist.
- [ ] The API gets the picture itself, only from `i.ytimg.com` and only with a valid video ID: time limit, size limit, no redirects, JPEG only. When that fails, the answer is "not found" and nothing else breaks.
- [ ] Pictures are kept in Redis for a day, so YouTube is not asked each time. The access check runs on every request.
- [ ] Rate limited per student. The answer is never stored by a proxy and does not contain the video ID. The video ID is not logged.

### REQ-API-028: Last 30 days on the dashboard

- **Status:** approved
- **Source:** REQ-ADM-026

**Acceptance criteria**
- [ ] The dashboard answer has one entry for each of the last 30 calendar days, oldest first, ending today: the date, the confirmed income by the rules of REQ-API-045, and the number of student accounts created. Days follow the same time zone setting.
- [ ] Only sums: no names, emails or payment details. Admin and Super Admin only, like the rest of the dashboard.

## Payments (REQ-API-040 to 045)

All of these are `approved` together with REQ-ADM-040 to 044 and REQ-STU-040 to 041. Details and choices: [docs/features/0007-payments.md](../features/0007-payments.md). Numbers marked *(setting)* can be changed through configuration. This is the hand-checked part of REQ-API-004; an online gateway stays draft there.

### REQ-API-040: Payment tables and course price

- **Status:** approved
- **Source:** owner, 2026-12-24 ("payment manage korar jonno feature banabe"); REQ-API-003 (payments part)

**Acceptance criteria**
- [ ] A course has an optional price: a whole number in the smallest unit of the currency (for example poisha), 0 to 100,000,000. Empty means "price not set", 0 means free.
- [ ] One currency for the whole site *(setting, default BDT)*. A payment stores its own amount and currency, so a later change does not touch old payments.
- [ ] Payment methods table: name, instructions (plain text), active or not, position.
- [ ] Payments table: student, course, amount, currency, method (and its name at that time), provider (only MANUAL for now), transaction ID, status, reason, who decided and when, dates. UUID IDs, Prisma only, indexes on every foreign key and on status with date.
- [ ] Payment status is one of: PENDING, CONFIRMED, REJECTED, CANCELLED, REFUNDED. Payments are never deleted.
- [ ] The database itself refuses a second PENDING payment of the same student for the same course, and a transaction ID already used with the same method in a PENDING, CONFIRMED or REFUNDED payment (upper and lower case count as the same).
- [ ] No card number, PIN or wallet password is ever asked for or stored.

### REQ-API-041: Student payment endpoints

- **Status:** approved
- **Source:** REQ-STU-040, 041, REQ-GLB-SEC-003, 005, 006

**Acceptance criteria**
- [ ] Reachable only with an access token from the `student` portal and the role STUDENT. Each endpoint has a "not allowed" test, and a student asking for another student's payment gets "not found".
- [ ] Read what is needed to pay for one course: title, price, currency, active payment methods, and the student's own state for it (enrolled, waiting payment). Only for a published course; anything else is "not found". Never contains lessons or video IDs.
- [ ] Send a payment: course, method and transaction ID. The amount is always taken from the course on the server. The price the student saw is sent along only to be compared: if it changed, the answer says so and nothing is stored.
- [ ] Refused when the course has no price or is free, the student is already enrolled, a payment is already waiting, the method is not active, or the transaction ID was already used.
- [ ] A student can cancel their own payment while it is PENDING.
- [ ] List of the student's own payments, paginated (at most 100 per page).
- [ ] Sending is limited to 10 payments per hour per student *(setting)*.

### REQ-API-042: Admin payment endpoints

- **Status:** approved
- **Source:** REQ-ADM-041 to 043, REQ-GLB-SEC-005, 012

**Acceptance criteria**
- [ ] Reachable only with an access token from the `admin` portal and the role SUPER_ADMIN or ADMIN. Each endpoint has a "not allowed" test.
- [ ] List (paginated, at most 100 per page, filters and search with Prisma only) and read one payment.
- [ ] Confirm (PENDING → CONFIRMED), reject (PENDING → REJECTED, reason required) and refund (CONFIRMED → REFUNDED, reason required), each in a transaction that checks the current status: two requests at once cannot both win.
- [ ] Record a payment for a student: student, course, amount, method, optional transaction ID. It is CONFIRMED at once. Refused when the student is already enrolled or has a PENDING payment for that course.
- [ ] Writes are limited like REQ-API-016.

### REQ-API-043: Payment and enrollment change together

- **Status:** approved
- **Source:** owner, 2026-12-24 ("student ra enroll korle course dekhte parbe otherwise dekhte parbe na")

**Acceptance criteria**
- [ ] Confirming or recording a payment enrolls the student in the same database transaction. If the enrollment fails, the payment is not confirmed.
- [ ] Refunding ends the enrollment in the same database transaction, unless another confirmed payment of the same student for the same course exists.
- [ ] A PENDING, REJECTED or CANCELLED payment never gives access to a course.
- [ ] Confirming goes through one function that does not depend on the provider, so a gateway can use it later.

### REQ-API-044: Price and payment method endpoints

- **Status:** approved
- **Source:** REQ-ADM-040, 044

**Acceptance criteria**
- [ ] SUPER_ADMIN and ADMIN can set or clear the price of a course and read the payment methods. Only SUPER_ADMIN can add or change a payment method. Each endpoint has a "not allowed" test.
- [ ] Payment methods are switched off, not deleted. At most 20 *(setting)*.

### REQ-API-045: Payment audit and income numbers

- **Status:** approved
- **Source:** REQ-ADM-001, REQ-GLB-SEC-012

**Acceptance criteria**
- [ ] An audit entry (who, which payment or course, IP, device) for: payment sent, cancelled, confirmed, rejected, recorded, refunded, price changed (old and new price), payment method added or changed.
- [ ] Logs and audit entries never contain a transaction ID or payment instructions.
- [ ] Dashboard numbers: payments waiting; income of the current month and in total, in the site currency. Income is CONFIRMED payments, so a refund takes the amount out again. Months follow a time zone *(setting, default Asia/Dhaka)*.

## Course cover picture (REQ-API-070 to 072)

Details: [docs/features/0015-course-cover-picture.md](../features/0015-course-cover-picture.md).

### REQ-API-070: File storage and malware scan

- **Status:** approved
- **Source:** REQ-GLB-003, REQ-GLB-SEC-007; owner, 2027-01-01 (pictures small and on the own server)

**Acceptance criteria**
- [ ] Pictures are stored in one private folder on our own server, outside everything that is served as a website. They are still there after a new deployment.
- [ ] The API gives out a picture only for a signed link to exactly that picture. A link that is changed, expired or not signed gets "not found", the same as a picture that does not exist. Only the picture names that the API makes itself are looked up, so no link can reach another file of the server.
- [ ] The links have their own limit of 600 requests per IP per minute *(setting)*, apart from the limit of REQ-API-006, because one page can show many pictures.
- [ ] Every stored picture is made as small as about 20 KB where it still looks good, and is never larger than 50 KB.
- [ ] Every file is scanned by ClamAV before it is opened or stored. A file with malware is refused.
- [ ] When the scanner or the storage does not answer in time, the upload is refused with "not available now" and nothing changes.
- [ ] Links to files work for 30 minutes at most. Links, keys and file names are never logged.
- [ ] Without the storage or the scanner settings the API starts, and every upload is refused with "not available now". With only one of the two storage settings (folder and public address) it does not start.

### REQ-API-071: Upload and remove the cover of a course

- **Status:** approved
- **Source:** owner, 2026-12-25 ("course er tumbnail upload ta missing lagtece")

**Acceptance criteria**
- [ ] Only with an access token from the `admin` portal and the role SUPER_ADMIN or ADMIN, for a course that is not deleted. This is checked before the file is read. Each endpoint has a "not allowed" test.
- [ ] JPEG, PNG or WebP, recognised by the content and not by the name or the stated type. At most 5 MB, at least 640 x 360 and at most 40 million pixels. Anything else is refused.
- [ ] The API stores a new WebP picture of 960 x 540, cut to fit from the middle, under a random name, in the size of REQ-API-070. Only when it would still be over 50 KB, it gets fewer pixels. The received file is never stored, and nothing of its extra data (place, camera, author) is kept.
- [ ] A new cover replaces the old one, and the old file is deleted. The cover can also be removed.
- [ ] At most 30 uploads per admin per hour *(setting)*, on top of the write limit of REQ-API-016.
- [ ] Uploading and removing are in the audit log with IDs only.

### REQ-API-072: Cover in course answers

- **Status:** approved
- **Source:** owner, 2026-12-25 ("course er tumbnail upload ta missing lagtece")

**Acceptance criteria**
- [ ] Every answer that lists or shows a course to an admin, an instructor, a student or a visitor holds a signed link to the cover, or nothing when the course has none. The rules for who gets the answer stay the same.
- [ ] The link holds a random file name only, no title and no ID.
