# 0019: Subjects in a course and their instructors

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner, 2026-12-30 ("course name is Dhakil-2027 for example and all subject will be under this like, arabic, bangla, ict etc. ebabe sajaw"; "admin course create korbe and subject create korbe shekhane instructor ke invite korbe tokhon instructor sey course e video dite parbe", "ekadhik instructor o thakte pare")
- **Apps affected:** api / instructor / admin / student / landing
- **Resulting REQ IDs:** REQ-API-090 to 093, REQ-ADM-090 to 092, REQ-INS-090 to 091, REQ-STU-090; dropped: REQ-ADM-022, REQ-INS-013, REQ-INS-014; changed: REQ-GLB-004, REQ-GLB-SEC-005, REQ-LND-009 and 010, REQ-INS-010, 011 and 015, REQ-ADM-021 and 023, REQ-API-019 to 022 and 032

## Problem

The owner sells one course per exam year, such as "Dakhil-2027", with all subjects in it. Today a course holds only sections and lessons, so each subject would have to be its own course that is bought and opened on its own. Today an instructor creates the course and is the only one who can add lessons. The owner wants admins to create the course and its subjects and to invite instructors, more than one if needed.

## Options

1. **A new level: course, subject, section, lesson (proposed).** Each subject keeps its own chapters and progress, and the course is bought once.
2. Use a section as the subject. Nothing to build, but a subject could have no chapters, all lessons of all subjects would share one long page, and 300 lessons per course is too few.
3. Keep one course per subject and sell them as a bundle. Payment, enrollment and refund would all have to handle several courses, and the student would still see separate courses.

## Choices made with defaults (owner can change)

| Question | Default |
|---|---|
| What is bought | The whole course, once. No price for a single subject. Subjects added later are included. |
| Where an instructor is invited to | A subject. In one step an instructor can also be added to all subjects of the course. |
| What an instructor can do | Sections, lessons, videos and notes in the own subjects. Not the course details, subjects, price or status. |
| Several instructors in a subject | Up to 10, all with the same rights. |
| Who publishes | An admin, with one button. The old "submit for review" step goes away, because the course now belongs to the admins. |
| New lessons in a published course | Live at once, as today, and in the audit log. |
| Subject without lessons | Allowed, shown as "Lessons coming soon". |
| Course with one subject | Looks as it does today. |
| Existing courses | Get one subject with the course title; nothing is lost. The instructor who owned the course becomes the instructor of that subject. Courses waiting for review become drafts. |
| Limits | 20 subjects per course; 30 sections and 300 lessons per subject. |

## Effect on work that is not on main yet

- 0012 (quizzes, questions, announcements, student progress) speaks of the instructor's "own course". It has to follow the subjects of the instructor.
- 0013 (dashboard) counts courses waiting for review, which no longer exist.
- 0015 (cover picture) lets the instructor upload the cover, which becomes the admin's task like the other course details.

Whichever reaches main second is adapted.

## Security impact

Touches REQ-GLB-SEC-003, 005, 006, 009 and 012. New stored data: subject names and which instructor works in which subject. Access stays on the course: enrollment, payment and the video rules (REQ-API-026) do not change. The ownership check of the instructor endpoints changes from "owns the course" to "is assigned to the subject", checked on every request, so a removed instructor loses access at once. Instructors get fewer rights than today. Without the review step, a video added to a published course is not checked by an admin first; this is already so today for published courses.

## Decision

Option 1 with the defaults above, when the owner merges the `req:` PR.
