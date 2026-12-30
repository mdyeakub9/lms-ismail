# 0019: Subjects in a course

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner, 2026-12-30 ("course name is Dhakil-2027 for example and all subject will be under this like, arabic, bangla, ict etc. ebabe sajaw")
- **Apps affected:** api / instructor / admin / student / landing
- **Resulting REQ IDs:** REQ-API-090 to 092, REQ-INS-090, REQ-ADM-090, REQ-STU-090; changed: REQ-LND-010, REQ-INS-011, REQ-API-032

## Problem

The owner sells one course per exam year, such as "Dakhil-2027", with all subjects in it. Today a course holds only sections and lessons, so each subject would have to be its own course that is bought and opened on its own.

## Options

1. **A new level: course, subject, section, lesson (proposed).** Each subject keeps its own chapters and progress, and the course is bought once.
2. Use a section as the subject. Nothing to build, but a subject could have no chapters, all lessons of all subjects would share one long page, and 300 lessons per course is too few.
3. Keep one course per subject and sell them as a bundle. Payment, enrollment and refund would all have to handle several courses, and the student would still see separate courses.

## Choices made with defaults (owner can change)

| Question | Default |
|---|---|
| What is bought | The whole course, once. No price for a single subject. Subjects added later are included. |
| Who fills a course | One instructor account per course, as today, for all its subjects. A teacher per subject would need its own access rules and is not part of this. |
| Subject without lessons | Allowed, shown as "Lessons coming soon". |
| Course with one subject | Looks as it does today. |
| Existing courses | Get one subject with the course title; nothing is lost. |
| Limits | 20 subjects per course; 30 sections and 300 lessons per subject. |

## Security impact

Touches REQ-GLB-SEC-003, 005, 006, 009 and 012. New stored data: subject names, no personal data. Access stays on the course: enrollment, payment and the video rules (REQ-API-026) do not change. New instructor inputs are checked like sections are today, and a subject counts only together with its own course.

## Decision

Option 1 with the defaults above, when the owner merges the `req:` PR.
