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

- **Status:** draft
- **Source:** plan doc, 2026-12-18

Register, login, 2FA, refresh token, roles, permissions, rate limit, as required by REQ-GLB-SEC-003, 004 and 005. Detailed acceptance criteria to be written in a `req:` PR before Phase 1 starts.

### REQ-API-003: Data model

- **Status:** draft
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
