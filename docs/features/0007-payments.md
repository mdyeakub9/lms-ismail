# 0007: Payments

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner ("payment manage korar jonno feature banabe"), 2026-12-24
- **Apps affected:** api, admin, student
- **Resulting REQ IDs:** REQ-API-040 to REQ-API-045, REQ-ADM-040 to REQ-ADM-044, REQ-STU-040 to REQ-STU-041

## Problem

A student may see a course only when enrolled (owner, 2026-12-24). Courses that cost money need a way to pay, a way for the owner's team to check the payment, and a link between the two: a confirmed payment must open the course. REQ-API-004, REQ-ADM-005 and REQ-STU-007 are one-line drafts; this file turns the first part of them into testable rules.

## Options

1. **Payments checked by hand (chosen for now).** The student sends money the way the course page explains (for example bKash, bank or cash) and enters the transaction ID. An admin compares it with the real account and confirms or rejects it. Needs no company account or keys, and works with any payment method. Cons: an admin has to look at every payment.
2. **Online gateway (Stripe, SSLCommerz, bKash checkout).** Confirms by itself. Needs a merchant account, keys and the owner's choice of gateway, none of which exist yet.

Option 1 does not block option 2: every payment has a `provider` (only `MANUAL` now), and there is one single "confirm" step that a gateway can call later.

## What is in this feature and what waits

| In this feature | Waits |
|---|---|
| Course price set by an admin | Online gateway |
| Payment methods with instructions, managed by the Super Admin | Coupons, discounts, installments, partial payments |
| Student pays for a course and sees their own payments | Invoice / receipt PDF, tax |
| Admin confirms, rejects, records and refunds payments | Emails about payment results (notifications), CSV export (REQ-ADM-007) |
| Income numbers on the dashboard | Upload of a payment screenshot (needs file storage and a malware scan, REQ-GLB-SEC-007) |

## Choices made with defaults (owner can change)

| Question | Default in the requirement |
|---|---|
| Currency | One currency for the whole site, a setting. Default BDT. Each payment keeps the currency it was made in. |
| Who sets the price | Admin or Super Admin, on the course page. Not the instructor. |
| No price set | The course cannot be bought; only an admin can enroll someone. This way no paid course is given away by mistake. |
| Price 0 | Free: no payment is needed. In this feature an admin still does the enrolling. |
| Price change | Only for new payments. A payment keeps the amount from the moment it was sent. |
| Who edits the payment methods | Only the Super Admin, because changing an account number sends students' money somewhere else. |
| Same transaction ID twice | Refused, unless the earlier payment was rejected or cancelled. |
| Cash or phone payments | An admin can record a payment for a student; it is confirmed at once. |
| Refund | The money is sent back outside the system. Marking the payment as refunded ends the student's access to the course. |

## Security impact

Touches REQ-GLB-SEC-003, 005, 006, 009 and 012. New stored data: prices, payment instructions, transaction IDs. No card number, PIN or wallet password is ever asked for or stored. The amount always comes from the server, never from the browser. A student sees only their own payments. Confirm, reject and refund check the current status inside a transaction, so two admins cannot both act on one payment. Every change is in the audit log, without the transaction ID or free text from the student.

## Decision

Option 1 with the defaults above. The owner handed the building and merging of this module to Claude on 2026-12-24 and reviews it afterwards.
