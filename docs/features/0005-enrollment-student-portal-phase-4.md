# 0005: Enrollment and Student portal (Phase 4)

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner ("student ra enroll korle course dekhte parbe otherwise dekhte parbe na"), 2026-12-24
- **Apps affected:** api, admin, student
- **Resulting REQ IDs:** REQ-STU-010 to REQ-STU-015, REQ-ADM-024 to REQ-ADM-025, REQ-API-023 to REQ-API-026

## Problem

Courses can be built and published, but no student can see one. The owner's rule is: a student sees a course only when enrolled. This file turns that rule, and the first part of the Student portal, into testable requirements.

## What is in Phase 4 and what waits

| In Phase 4 | Waits (stays draft) |
|---|---|
| Enrollment: an admin enrolls a student in a published course and can remove them | Paying for a course and automatic enrollment after payment (payments feature) |
| Student portal login screens: register, confirm email, log in, forgot/reset/set/change password, optional 2FA, logout | Phone number and other profile fields (rest of REQ-STU-008) |
| Course catalog for logged-in students: basic details only | Quiz, assignment, certificate, payment history, notifications (REQ-STU-004 to 007, 009) |
| "My courses" with progress, course page, lesson player with watermark, mark a lesson complete | Resume a video at the exact second (rest of REQ-STU-002) |

## Options for who enrolls

1. **Admins enroll (chosen).** Works today and gives nothing away for free. Payments will later enroll a student through the same function in the API.
2. Students enroll themselves in any course. There is no price yet, so every course the owner wants to sell would be free.

## Options for resume

1. **Open the next lesson that is not complete (chosen).** Needs no outside script.
2. Resume at the exact second. Needs YouTube's player script, which the strict Content-Security-Policy (scripts only from our own origin) does not allow.

## Choices made with defaults (owner can change)

| Question | Default in the requirement |
|---|---|
| What a student who is not enrolled sees | Title, summary, description, instructor name, and the names of sections and lessons. No video and no notes. |
| Removing a student | Access stops at the next request. Progress is kept and comes back if the student is enrolled again. |
| Course is unpublished or under review again | It stays in "My courses" marked "Not available right now"; its lessons do not open. |
| Watermark | The student's name and email, moving over the video. There is no phone number in the system yet. |
| Full screen | A button of our own that enlarges the video together with the watermark. YouTube's own full-screen button is off, because it would hide the watermark. |
| Idle logout | None for students (a long video would log them out). The limit of 2 devices still applies. |
| Write limit | 120 progress changes per minute per student *(setting)*. |

## Security impact

Touches REQ-GLB-SEC-002 to 006, 008, 009, 012. New stored data: enrollments and lesson progress. This is the first time a student gets a YouTube video ID, so each request for a lesson checks login, role, an active enrollment and that the course is published. Known limit, already accepted in REQ-GLB-SEC-008: an enrolled student who extracts an unlisted link can share it.

## Decision

Option 1 in both cases, with the defaults in the table. Approved by merging the `req:` PR.
