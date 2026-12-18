<!--
PR title rules:
  req: ...   -> changes docs/requirements/ only (needs owner approval)
  feat: ...  -> builds an approved requirement
  fix: / chore: / docs: / ci: / refactor: / test: -> everything else
One PR = one app, unless the requirement truly spans apps (say why below).
-->

## Requirements

<!-- Every REQ ID this PR implements or changes. CI fails a feat:/fix: PR without one. -->
REQ IDs: 

Feature discussion (if any): docs/features/

## Which part changed

- [ ] apps/landing
- [ ] apps/admin
- [ ] apps/instructor
- [ ] apps/student
- [ ] apps/api
- [ ] packages/*
- [ ] docs / repo setup only

## What changed and why

## How it was tested

- [ ] `pnpm check` passes locally (lint, boundaries, typecheck, test)
- [ ] New or changed behavior has tests, including at least one "not allowed" case

## Security checklist (required for any apps/api or auth change; tick N/A items too)

- [ ] Every new or changed route validates its input with Zod (body, params, query)
- [ ] Every route checks authentication, role, AND ownership of the record (no IDOR)
- [ ] No raw SQL string building; database access only through the ORM / parameterized queries
- [ ] No secret, token, password or personal data in code, logs, error responses or the frontend bundle
- [ ] Errors returned to the client are generic; no stack traces or internal messages
- [ ] Rate limits apply to any login, OTP, password reset or other abusable endpoint
- [ ] File uploads (if any) check type and size, rename files, and go to private storage
- [ ] YouTube video IDs are returned only to logged-in, enrolled students
- [ ] Admin actions write an audit log entry
- [ ] No new dependency without a reason; `pnpm audit` is clean
- [ ] Nothing here weakens a `REQ-GLB-SEC-*` requirement

## Requirement scope

- [ ] This PR builds only what the listed REQ IDs ask for, nothing extra
