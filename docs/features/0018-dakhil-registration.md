# 0018: Dakhil registration, alone or together with a course

- **Status:** agreed when the `req:` PR is merged, except the drafts named below
- **Started by / date:** owner, 2026-12-30 ("amader service holo duita: 1. dhakil registration service 2. Course 3. kew chaile duita eksathew nite pare")
- **Apps affected:** api, admin, student
- **Resulting REQ IDs:** REQ-API-080 to REQ-API-083, REQ-ADM-080 to REQ-ADM-081, REQ-STU-080 to REQ-STU-081. Draft until the owner answers: REQ-API-082, REQ-STU-081.

## Problem

The owner sells two services: Dakhil registration and courses. A student may take one or both together. The student pays when buying, to a bKash number shown on the page; an admin accepts the payment, and only then does the student get what was bought. Today only a single course can be bought.

## What already exists (feature 0007)

- Payment methods with instructions, managed by the Super Admin. The bKash number is entered there and shown on the payment page.
- The student sends the transaction ID; an admin confirms or rejects; a confirmed payment opens the course in the same step.

## Options

1. **One payment that can hold the registration, a course, or both (proposed).** One bKash transfer, one transaction ID and one check by the admin, also when both are taken together.
2. **Treat the registration as a hidden "course".** Less code, but the registration would appear among the courses with lessons and progress, and there would be no place for the student's details.
3. **Two separate payments when both are taken.** Simple, but it is not "together": the student sends money twice and an admin checks twice.

## Choices made with defaults (owner can change)

| Question | Default in the requirement |
|---|---|
| What "Dakhil registration" means | The student gives their details and the owner's team does the registration for the Dakhil exam. **To be confirmed by the owner.** |
| Which details are asked | **To be answered by the owner.** REQ-API-082 and REQ-STU-081 stay draft until then. |
| Price of both together | The two prices added up, no discount. |
| How many courses in one payment | One course at most, with or without the registration. |
| How often | One registration per student. |
| Who sets the price and opens or closes the service | Admin or Super Admin. |
| Payment rejected | Nothing is given; the student can pay again. |
| Refund | The whole payment: the course closes and the registration is cancelled. |
| After the registration is paid | An admin marks it as done when the team has finished; the student sees the status. |

## What waits

Discounts, several courses in one payment, refunding half of a payment, uploading a photo or document (needs file storage and a malware scan, REQ-GLB-SEC-007), emails about the status, and showing the service on the public website.

## Security impact

Touches REQ-GLB-SEC-003, 005, 006, 009 and 012. New stored data: the registration details of students, many of them under 18. They are encrypted in the database, shown only to the student and to admins, and never written to logs or the audit log. The amount always comes from the server. A student sees only their own registration.

## Decision

Option 1 with the defaults above, when the owner merges the `req:` PR.
