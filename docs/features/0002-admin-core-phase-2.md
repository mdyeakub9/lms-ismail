# 0002: Admin portal core (Phase 2)

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner (plan doc phase 2 "Admin core"), 2026-12-18
- **Apps affected:** admin, api
- **Resulting REQ IDs:** REQ-ADM-012 to REQ-ADM-020, REQ-API-016 to REQ-API-018

## Problem

After Phase 1 the API can log people in, but nobody can use it: there are no screens, and staff accounts can only be made by a server command. Phase 2 of the plan is "Admin core": the Admin portal with its login screens, managing students, instructors and admins, CSV import and the audit log. The Phase 2 lines in `02-admin.md` (REQ-ADM-001, 002, 003, 008, 009) are one-line drafts; this file turns the Phase 2 part of them into testable rules.

## What is in Phase 2 and what waits

| In Phase 2 | Waits for a later phase (stays draft) |
|---|---|
| Admin portal login screens (password, 2FA, first-time 2FA setup, forgot/reset password, change password, logout) | Admission and fees (needs courses and payments, REQ-API-004 still open) |
| Student list, search, add one, CSV import, block/unblock | Dashboard income and active-course numbers (needs payments, courses) |
| Instructor list, add, block/unblock | Course approve/publish (Phase 3) |
| Admin accounts: only the Super Admin adds or blocks admins | Editable roles and permissions (REQ-ADM-008); fixed per role for now |
| Audit log viewer | Report export, notices, site settings, "view as" student |
| Simple dashboard: student and instructor counts | Editing a user's name or email, deleting users |

## Options for creating accounts

1. **Invite link (chosen).** The admin types name + email. The person gets an email with a single-use "set your password" link (valid 72 hours). The admin never knows anyone's password. Setting the password also confirms the email.
2. Admin types a temporary password and the user must change it at first login. Simpler, but the admin knows the password for a while and it is often sent over chat or SMS. Weaker.

## Choices made with defaults (owner can change)

| Question | Default in the requirement |
|---|---|
| Who manages whom | Admin: students and instructors. Super Admin: also admins. Nobody can block themselves, and nobody can touch a Super Admin from the portal. |
| Who sees the audit log | Super Admin only. |
| New accounts | Invite email with "set password" link, 72 hours, can be re-sent. |
| CSV import | Columns `name,email`; up to 500 rows and 1 MB per file. Checked fully first: if any row is wrong, nothing is created and every wrong row is listed. Emails that already have an account are skipped and listed. |
| CSV file storage | The file is read in memory and never stored, so the object-storage and malware-scan rules for stored files (REQ-GLB-SEC-007) have nothing to store; type and size checks still apply. |
| Block | Takes effect at once: all logins of that person end. Optional reason, kept in the audit log. |
| Idle logout in the Admin portal | After 30 minutes without activity. |
| Login token in the browser | Access token only in memory (never localStorage); a page reload uses the refresh cookie. |

### Known limit

Invited **students** and **instructors** set their password on a page in their own portal. Those portals get their login screens in their own phases, so until then an invited student or instructor receives the email but the link page does not exist yet. The admin can re-send the invite later. Invited **admins** can finish at once, because the Admin portal page is built in this phase.

## Security impact

Touches REQ-GLB-SEC-002 to 007, 012. New inputs: user forms, CSV upload, list filters. New stored data: invitation tokens (hash only), block reason in the audit log. Admins can now see students' and instructors' names and emails (needed to manage them). Every admin action is audited. Role rules are checked on the server for every request; the portal only hides what the server already refuses.

## Decision

Invite link (option 1) and the defaults above. Approved by merging the `req:` PR.
