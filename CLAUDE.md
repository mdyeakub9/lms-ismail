# Rules for Claude (and any AI or human) working in this repo

These rules are not optional. If a task conflicts with them, stop and say so.

## 1. Requirements are the only source of truth

- All requirements live in `docs/requirements/`. Nothing else (chat, comments, ideas, other docs) is a requirement.
- Before writing code, read `docs/requirements/00-global.md` and the file for the app you are changing.
- Build **only** what a requirement with `Status: approved` asks for. Do not add features, screens, fields, endpoints, settings or "nice to haves" that no approved requirement names.
- If the task is not covered by an approved requirement, **do not write code**. Propose a feature discussion file in `docs/features/` (copy `_template.md`) and stop.
- If a requirement is unclear, ask. Do not guess and do not "improve" it.
- Never edit `docs/requirements/` except in a PR whose title starts with `req:` that the owner asked for. CI and CODEOWNERS enforce this.

## 2. Every part is separate (no mixing)

| Folder | What | Requirement file | REQ prefix |
|---|---|---|---|
| `apps/landing` | Public website (Next.js) | `01-landing.md` | `REQ-LND` |
| `apps/admin` | Admin portal (React + Vite) | `02-admin.md` | `REQ-ADM` |
| `apps/instructor` | Instructor portal (React + Vite) | `03-instructor.md` | `REQ-INS` |
| `apps/student` | Student portal (React + Vite) | `04-student.md` | `REQ-STU` |
| `apps/api` | Backend (Node.js + Express) | `05-api.md` | `REQ-API` |
| `packages/shared` | Types and Zod schemas only | | |
| `packages/ui` | Common presentational components only | | |
| `packages/config` | Shared tsconfig | | |

- An app never imports from another app. Shared code goes in `packages/`. `pnpm boundaries` checks this and CI blocks the PR.
- Frontends talk to the API over HTTP only. They never hold secrets or database code.
- In `apps/api`, a module is used by others only through its `index.ts`.
- One PR changes one app, unless the requirement truly spans apps (explain in the PR).
- Each app has its own `CLAUDE.md` with extra rules. Read it.

## 3. Security is non-negotiable

- Every `REQ-GLB-SEC-*` requirement in `00-global.md` applies to every change. None may be skipped, delayed or weakened to ship faster.
- Backend: validate every input with Zod, check authentication + role + ownership on every route, use the ORM (no string-built SQL), return generic errors, never log secrets or personal data.
- Never commit `.env` files, keys, tokens or passwords. Use `.env.example` for names only.
- Never disable a lint rule, test, CI check or security header to make something pass. Fix the cause.
- New dependency: only with a clear reason, and `pnpm audit` must stay clean.

## 4. How work happens

1. Idea → `docs/features/NNNN-short-name.md` (discussion).
2. Owner agrees → `req:` PR adds or changes REQ IDs in `docs/requirements/`.
3. Build → branch `feat/REQ-XXX-NNN-short-name`, PR title `feat: ...`, REQ IDs in the PR description, fill the PR template including the security checklist.
4. CI green + owner review → merge. Never push directly to `main`.
5. Big technical choices are recorded in `docs/decisions/` (ADR).

## 5. Before you open a PR

Run `pnpm check` (lint, boundaries, typecheck, test). Add tests for new behavior, including at least one "not allowed" case for every protected route.
