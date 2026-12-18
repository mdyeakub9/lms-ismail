# 0001: Authentication and core security (Phase 1)

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner (plan doc phase 1), 2026-12-18
- **Apps affected:** api
- **Resulting REQ IDs:** REQ-API-002, REQ-API-006 to REQ-API-015

## Problem

Nothing else can be built safely until people can register, log in and be checked for their role. REQ-API-002 was a one-line draft; this file turns it into testable rules.

## Options

1. **Short access token + rotating refresh cookie (chosen).** Access token (15 min) in memory of the portal, refresh token in an httpOnly cookie, sessions stored in PostgreSQL. Matches REQ-GLB-SEC-004, works with many API servers, sessions can be ended at once.
2. Server sessions in Redis only. Simple, but REQ-GLB-SEC-004 asks for access + refresh tokens with reuse detection.
3. A hosted login service (Auth0, Clerk...). Less code, but monthly cost per user, data outside Hetzner, less control.

## Choices made with defaults (owner can change)

| Question | Default in the requirement |
|---|---|
| Who can self-register? | Only students. Staff accounts are created by a server command (first Super Admin) and by admins in Phase 2. |
| Login with | Email + password (phone/SMS login needs an SMS provider; can be added later). |
| Devices per student | 2 at once; a 3rd login ends the oldest. |
| Lockout | 5 wrong passwords → 15 minutes locked. |
| 2FA | Required for Super Admin, Admin, Instructor; optional for students. 10 recovery codes. |
| Email provider | SMTP setting; provider chosen before launch. |

## Security impact

Touches REQ-GLB-SEC-002 to 006, 009, 010, 012. New personal data: name, email, password hash, IP/device in audit log and sessions. Only the user sees their own data in Phase 1.

## Decision

Option 1. Approved by merging the `req:` PR.
