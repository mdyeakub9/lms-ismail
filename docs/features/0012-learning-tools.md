# 0012: Quizzes, questions, announcements and student progress

- **Status:** open (the owner asked for the missing features to be added, 2026-12-25; merging the `req:` PR agrees to this file)
- **Started by / date:** owner, 2026-12-25 ("aro ki ki baki ace tumi dekhe add korte thako")
- **Apps affected:** api / instructor / student
- **Resulting REQ IDs:** REQ-API-050 to 054, REQ-INS-050 to 053, REQ-STU-050 to 052

## Problem

A student can watch lessons, but cannot test what was learned, ask the teacher anything, or hear from the teacher. An instructor cannot see how the students are doing. The first students prepare for the Dakhil 2027 exam in all their subjects, and part of that exam is multiple choice.

## What is still missing in the LMS, and in which order

| Order | Feature | Drafts | Why here |
|---|---|---|---|
| 1 | Multiple-choice quizzes with a time limit | REQ-INS-003, REQ-STU-004 | Exam practice. Needs no outside service. |
| 2 | Questions to the teacher under a lesson | REQ-INS-006 | A student who is stuck has nowhere to ask. |
| 3 | Course announcements | REQ-INS-007 | Class times, exam dates, changes. |
| 4 | Progress of the own students | REQ-INS-005 | The teacher sees who falls behind. |
| Later | PDF sheets, assignments with files | REQ-INS-002, 004, REQ-STU-005 | Need file storage and a malware scan first (REQ-GLB-SEC-007). |
| Later | Email and SMS notifications | REQ-STU-009 | Need a mail and SMS provider. |
| Later | Certificates, report export, view as student, profile | REQ-STU-006, 008, REQ-ADM-007, 011 | Useful once courses are running. |
| Owner decides | Batch, class, attendance, result sheet; online payment gateway | REQ-API-004, 005 | Open questions of the plan. |

This file covers 1 to 4.

## Options

**Quiz.** (1) Our own quiz with one right answer per question, marked by the server **(chosen)**. (2) A link to Google Forms: nothing to build, but results stay outside, and anybody with the link gets in.

**Who sees a question.** (1) Everyone enrolled in the course, without the name of the student who asked **(chosen)**: one answer helps all, and no student is shown to others by name. (2) Only the asker and the teacher: the same question gets asked many times. (3) Everyone, with names: students would be shown to people they do not know.

## Choices

| Topic | Choice |
|---|---|
| Place of a quiz | It belongs to a section (chapter) and is shown after its lessons. |
| Question | 2 to 6 choices, exactly one right, an optional explanation. Plain text; Arabic is shown from right to left by itself. |
| Settings | Pass mark in percent, optional time limit, optional number of tries. The best try counts. |
| Result | At once, with the right answers and explanations. |
| Lost connection | Every chosen answer is saved at once. When the time is over, the saved answers count. |
| Editing after students took it | An old result keeps the questions as they were. |
| Admin review | The review of a course covers sections and lessons. Quizzes and announcements do not wait for a review; each change is in the audit log. |
| Lesson progress | Stays "lessons complete" (REQ-STU-015). A quiz does not change it. |
| Student data an instructor sees | Name, progress and quiz results. Never the email address. |

## Security impact

Touches REQ-GLB-SEC-003, 005, 006, 009 and 012. New stored data: quizzes, tries with answers and score, questions to the teacher and replies, announcements. All text is plain text. The right answers never leave the server before a try is finished, and the score and the time are worked out only by the server. Every student request checks the login, the active enrollment and that the course is published; every instructor request checks that the course is their own. No new dependency, no file, no outside service.

## Decision

As marked above.
