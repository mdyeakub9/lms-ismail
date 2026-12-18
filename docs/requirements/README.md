# Requirements

This folder is the **only** source of truth for what the LMS does. If it is not written here with `Status: approved`, it is not built.

## Files

| File | Covers | REQ prefix |
|---|---|---|
| [00-global.md](00-global.md) | Rules for every part: roles, structure, hosting, video, security, performance | `REQ-GLB`, `REQ-GLB-SEC` |
| [01-landing.md](01-landing.md) | Public website | `REQ-LND` |
| [02-admin.md](02-admin.md) | Admin portal | `REQ-ADM` |
| [03-instructor.md](03-instructor.md) | Instructor portal | `REQ-INS` |
| [04-student.md](04-student.md) | Student portal | `REQ-STU` |
| [05-api.md](05-api.md) | Backend API | `REQ-API` |

## Format of one requirement

```markdown
### REQ-ADM-012: Short title

- **Status:** draft | approved | done | dropped
- **Source:** who asked, when (and feature discussion link if any)

What must be true, in plain words.

**Acceptance criteria**
- [ ] Testable statement 1
- [ ] Testable statement 2
```

- IDs never change and are never reused. A dropped requirement keeps its ID with `Status: dropped`.
- `draft` = written down but **not** agreed. Nothing is built from a draft.
- `approved` = the owner agreed. Can be built.
- `done` = built, merged, acceptance criteria met.

## How a requirement changes

1. Discuss in `docs/features/NNNN-name.md`.
2. Open a PR titled `req: ...` that changes only `docs/requirements/` (plus the feature file, a decision record, or `docs/CHANGELOG.md`). CI rejects a `req:` PR that touches code, and rejects any other PR that touches this folder.
3. The owner (@mdyeakub9) merges it. Only then can code be written for it.
