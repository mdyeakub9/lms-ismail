# 0022: Two-factor authentication is optional

- **Status:** agreed
- **Started by / date:** owner, 2027-01-01
- **Apps affected:** admin / instructor / api
- **Resulting REQ IDs:** changes REQ-GLB-SEC-004, REQ-ADM-012, REQ-INS-008, REQ-API-012, REQ-API-015, REQ-API-017

## Problem

Super Admins, Admins and Instructors have to set up two-factor authentication (2FA) at their first login and cannot switch it off. The owner wants it to be a choice. Students already have that choice (REQ-STU-010, REQ-API-012).

## Options

1. Optional for instructors only; Super Admins and Admins keep it mandatory.
2. Optional for instructors and admins; only the Super Admin keeps it mandatory.
3. Optional for every role in all portals. Simplest for the users, weakest protection.

## Security impact

- Touches `REQ-GLB-SEC-004` (authentication) and lowers the protection of staff accounts: without 2FA, a stolen or guessed password is enough to log in. Admin accounts can see the data of all students and their payments.
- What stays: argon2id passwords, rate limits and lockout (`REQ-GLB-SEC-003`), short sessions, and the audit log entry for 2FA on and off (REQ-API-014).
- Switching 2FA off needs the password and a current code, and works only for one's own account.
- No new data and no new kind of input.

## Decision

Option 3, chosen by the owner on 2027-01-01 after the risk above was explained and option 1 was recommended. Accounts that already have 2FA on keep it until their owner switches it off.
