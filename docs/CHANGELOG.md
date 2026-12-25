# Changelog

## Unreleased

- Fix: the API starts under `pnpm dev` on Windows; its dev script now uses the Node.js watch mode instead of `tsx watch` (REQ-API-001).
- Fix: `db:migrate` and `db:migrate:dev` read `DATABASE_URL` from the root `.env`, so the local steps in the README work; a value already set in the environment still wins (REQ-API-007).
- Requirements: Phase 4 enrollment and Student portal detailed (REQ-STU-010 to 015, REQ-ADM-024 to 025, REQ-API-023 to 026); feature discussion 0005.
- Shared modal and toast in `packages/ui`: a normal, a wide and a full-screen modal, "are you sure?" questions in a modal, results as toasts. First used on the Admin account page (REQ-GLB-011).
- Admin portal: every form and question opens in a modal and every result is a toast: people, course review, prices, enrollments, payments, payment methods, CSV import, login and password pages (REQ-GLB-011).
- Instructor portal: new course, course details, sections, lessons, video preview and change password open in a modal; every question is a modal and every result a toast (REQ-GLB-011).
- Student portal: change password, two-step login on and off and every question open in a modal; results of payments, lessons, login and registration are toasts (REQ-GLB-011).
- Requirements: lesson pictures and a clear difference between completed and open lessons (REQ-API-027, REQ-STU-016).
- API: an enrolled student gets the picture of a lesson's video from the API itself; the video ID and YouTube's address stay hidden (REQ-API-027).
- Student portal: new course and lesson pages with a picture for every lesson, a clear difference between completed and open lessons, progress in percent, and the video in the whole window. Course covers are photos (REQ-STU-016).
- Login, register, two-step and password pages of all three portals have a new look: logo and form in one column, icons in the fields, and a photo of Darul Uloom Deoband in place of the drawing (REQ-GLB-010).
- Requirements: the Instructor portal shows course photos in place of drawn covers, and the course page opens with them (REQ-INS-015).
- Instructor portal: the course page opens with the cover photo, status, number of sections and lessons and the submit button; sections and lessons are one clear list. Course covers are photos (REQ-INS-015).
- Requirements: payments checked by hand detailed (REQ-API-040 to 045, REQ-ADM-040 to 044, REQ-STU-040 to 041); feature discussion 0007.
- Phase 3 Instructor portal (REQ-INS-008 to 014): login with 2FA (first-time setup with QR code and recovery codes), forgot/reset/set/change password, logout and logout everywhere, 30-minute idle logout, access token in memory only; strict security headers (only the youtube-nocookie player may be framed); My courses list with status filter and pages; new course; course builder with sections and lessons, drag-and-drop and up/down ordering, moving lessons between sections, YouTube link check and preview; submit for review, cancel, review reasons, delete never-published courses. All screen text in one messages file (REQ-GLB-009).
- Phase 3 Admin portal course review (REQ-ADM-021, 022): Courses page (waiting for review first, title search, status filter, pages), read-only course view with YouTube preview, approve, send back and unpublish with a reason; dashboard course counts; only the youtube-nocookie player may be framed.
- Admin portal payments (REQ-ADM-040 to 044): payments list with search and status filter, confirm, reject and refund, recording a payment received outside the portal, course price, payment methods (Super Admin), waiting payments and income on the dashboard.
- Student portal payments (REQ-STU-040, 041): price and "Pay" link on a course, a page with the payment methods and a field for the transaction ID, and the list of own payments with cancel and "Pay again".
- Payments API (REQ-API-040 to 045): course price, payment methods managed by the Super Admin, students send a transaction ID, admins confirm, reject, record and refund; payment and enrollment change in one transaction; audit entries and income numbers.
- Phase 3 API: course management (REQ-API-019 to 022): course, section and lesson tables with soft delete and a database check that only YouTube IDs are stored; instructor endpoints for courses, sections, lessons, drag-and-drop order, moving lessons, submit and cancel review, with ownership on every query, a course lock while in review, limits per instructor and per course, per-instructor write limit and an audit entry for every change; admin endpoints to list and view courses and approve, send back or unpublish with a reason; dashboard course counts.
- Phase 4 API: enrollment and student course access (REQ-API-023 to 026): admins enroll and remove students, students see the catalog, their courses and progress, and a lesson with its video ID only while enrolled in a published course.
- Phase 4 Student portal (REQ-STU-010 to 015): register, email check, login with optional 2FA, set and reset password, My courses, catalog with search, course page, lesson page with the video player and watermark, progress, and My account.
- Phase 4 Admin portal enrollment (REQ-ADM-024, 025): enroll and remove a student on the student's page, and the enrolled students on the course page.
- Fix: a wrong current password or 2FA code on the Admin account page no longer logs the admin out (REQ-ADM-012).
- Redesigned Instructor portal in the shared look, with a list of what is missing before a course can be submitted (REQ-GLB-010, REQ-INS-015).
- Shared look for the portals in `packages/ui` and the redesigned Admin portal (REQ-GLB-010, REQ-ADM-023).
- Requirements: modals for actions and toasts for messages in the three portals (REQ-GLB-011); feature discussion 0008.
- Requirements: shared look for the Admin and Instructor portals (REQ-GLB-010, REQ-ADM-023, REQ-INS-015); feature discussion 0004.
- Requirements: Phase 3 course management detailed (REQ-INS-008 to 014, REQ-ADM-021 to 022, REQ-API-019 to 022); portal language set to English (REQ-GLB-009 approved); feature discussion 0003.

- Fix: a wrong current password on "Change password" no longer logs an instructor out (REQ-INS-008).
- Phase 2 Admin portal (REQ-ADM-012 to 020): login with 2FA (first-time setup with QR code and recovery codes), forgot/reset/set/change password, logout and logout everywhere, 30-minute idle logout, access token in memory only; dashboard counts; student, instructor and admin lists with search, filter and pages; add by invitation, re-send, block/unblock with reason; CSV student import; Super Admin audit log; strict security headers for the built portal.
- Website builder (REQ-ADM-032, REQ-API-033, REQ-LND-016): the home page is made of sections that admins add, order, hide, copy and remove in a full-page modal with a live desktop and phone preview; twelve kinds of sections, five colour themes, menu links, footer and search texts. Texts saved before keep working. Notices are added and changed in a modal, with results as toasts (REQ-ADM-031, REQ-GLB-011).
- Requirements: landing page for Dakhil 2027 students (REQ-LND-017, REQ-ADM-033, REQ-API-034); feature discussion 0011.
- Requirements: website builder (REQ-ADM-032, REQ-API-033, REQ-LND-016); feature discussion 0009.
- Fix: the public website opens again with `pnpm dev` (REQ-LND-008). `next dev` could not follow the `.js` imports in `packages/shared`.
- Public website: the course page shows the course's price (REQ-LND-010).
- Public website (REQ-LND-008 to 015): home page, course list with search, course pages with section and lesson titles, notices, about and contact pages, links to the Student portal, titles and descriptions for search engines with sitemap and robots.txt, and a strict Content-Security-Policy with a new nonce for every visit.
- Admin portal website management (REQ-ADM-030, 031): Website page with a draft of the public texts, publish with confirmation and a warning when another admin changed them; Notices page to add, edit, publish, unpublish and delete notices.
- Landing page API (REQ-API-030 to 032): website texts with a private draft, publish and a version check so two admins cannot overwrite each other; notices with draft, publish, unpublish and soft delete; an audit entry for every change; public read-only endpoints for the published texts, notices and courses (titles only, never videos or notes).
- Requirements: landing page management (REQ-API-030 to 032, REQ-ADM-030 to 031, REQ-LND-008 to 015); feature discussion 0006.
- Phase 2 API: admin user management (REQ-API-016 to 018): dashboard counts, student/instructor/admin lists with search and status filter, invitation accounts with a single-use set-password link, block/unblock that ends all sessions, CSV student import (in memory, all-or-nothing, 500 rows / 1 MB), Super Admin audit log viewer, audit entries with actor and target, per-admin write limits.
- Requirements: Phase 2 admin core detailed (REQ-ADM-012 to 020, REQ-API-016 to 018); feature discussion 0002.
- Phase 1 API: authentication and core security (REQ-API-002, REQ-API-006 to 015): student registration with email verification, login per portal with lockout, 15-minute access tokens with rotating refresh cookies and reuse detection, CSRF, student device limit, password reset/change, TOTP 2FA with recovery codes (mandatory for staff), deny-by-default role checks, Redis rate limits, append-only audit log, first Super Admin command.
- Requirements: Phase 1 authentication and core security detailed (REQ-API-002, REQ-API-006 to 015); feature discussion 0001.
- Phase 0: repository foundation. Separate apps (landing, admin, instructor, student, api) and shared packages; requirements, feature and decision folders; CLAUDE.md rules; PR template with REQ IDs and security checklist; CI with lint, import boundary check, typecheck, tests, build, dependency audit, dependency review, CodeQL and secret scanning; local Postgres + Redis via Docker.
