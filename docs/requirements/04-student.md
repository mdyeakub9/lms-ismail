# 04 — Student portal (apps/student)

Also read [00-global.md](00-global.md): every `REQ-GLB` and `REQ-GLB-SEC` requirement applies here.

REQ-STU-001 to 009 are `draft`, copied from the plan doc for discussion. **A draft may not be built until the owner changes its status to `approved` in a `req:` PR.**

### REQ-STU-001: Dashboard (running courses, progress)

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-STU-002: Video player with resume from last position

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-STU-003: Mark lesson complete

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-STU-004: Take quiz and see result

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-STU-005: Submit assignment

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-STU-006: Download certificate

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-STU-007: Payment history

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-STU-008: Profile

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-STU-009: Notifications

- **Status:** draft
- **Source:** plan doc, 2026-12-18

## Payments (REQ-STU-040 to 041)

`approved` together with REQ-API-040 to 045. Details: [docs/features/0007-payments.md](../features/0007-payments.md).

### REQ-STU-040: Pay for a course

- **Status:** approved
- **Source:** owner, 2026-12-24 ("payment manage korar jonno feature banabe")

**Acceptance criteria**
- [ ] A payment page for one published course with a price: course title, amount, the active payment methods with their instructions, and a field for the transaction ID.
- [ ] After sending, the page says that the payment is waiting for a check and that the course opens once it is confirmed.
- [ ] Clear messages when the price changed, a payment is already waiting, the student is already enrolled, or the transaction ID was already used.
- [ ] The page never asks for a card number, PIN or password.

### REQ-STU-041: My payments (first part of REQ-STU-007)

- **Status:** approved
- **Source:** REQ-STU-007

**Acceptance criteria**
- [ ] List of the student's own payments, newest first: course, amount, method, transaction ID, date, status, and the reason when rejected or refunded.
- [ ] A waiting payment can be cancelled after a confirmation. A rejected or cancelled one has a "Pay again" link.
