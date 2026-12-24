# Changelog

## Unreleased

- Requirements: Phase 4 enrollment and Student portal detailed (REQ-STU-010 to 015, REQ-ADM-024 to 025, REQ-API-023 to 026); feature discussion 0005.
- Requirements: Phase 3 course management detailed (REQ-INS-008 to 014, REQ-ADM-021 to 022, REQ-API-019 to 022); portal language set to English (REQ-GLB-009 approved); feature discussion 0003.

- Phase 2 Admin portal (REQ-ADM-012 to 020): login with 2FA (first-time setup with QR code and recovery codes), forgot/reset/set/change password, logout and logout everywhere, 30-minute idle logout, access token in memory only; dashboard counts; student, instructor and admin lists with search, filter and pages; add by invitation, re-send, block/unblock with reason; CSV student import; Super Admin audit log; strict security headers for the built portal.
- Phase 2 API: admin user management (REQ-API-016 to 018): dashboard counts, student/instructor/admin lists with search and status filter, invitation accounts with a single-use set-password link, block/unblock that ends all sessions, CSV student import (in memory, all-or-nothing, 500 rows / 1 MB), Super Admin audit log viewer, audit entries with actor and target, per-admin write limits.
- Requirements: Phase 2 admin core detailed (REQ-ADM-012 to 020, REQ-API-016 to 018); feature discussion 0002.
- Phase 1 API: authentication and core security (REQ-API-002, REQ-API-006 to 015): student registration with email verification, login per portal with lockout, 15-minute access tokens with rotating refresh cookies and reuse detection, CSRF, student device limit, password reset/change, TOTP 2FA with recovery codes (mandatory for staff), deny-by-default role checks, Redis rate limits, append-only audit log, first Super Admin command.
- Requirements: Phase 1 authentication and core security detailed (REQ-API-002, REQ-API-006 to 015); feature discussion 0001.
- Phase 0: repository foundation. Separate apps (landing, admin, instructor, student, api) and shared packages; requirements, feature and decision folders; CLAUDE.md rules; PR template with REQ IDs and security checklist; CI with lint, import boundary check, typecheck, tests, build, dependency audit, dependency review, CodeQL and secret scanning; local Postgres + Redis via Docker.
