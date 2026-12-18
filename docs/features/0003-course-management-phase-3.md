# 0003: Course management (Phase 3)

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner (plan doc phase 3 "Course management"), 2026-12-18
- **Apps affected:** api, instructor, admin
- **Resulting REQ IDs:** REQ-GLB-009 (language), REQ-INS-008 to REQ-INS-014, REQ-ADM-021 to REQ-ADM-022, REQ-API-019 to REQ-API-022

## Problem

After Phase 2 admins can invite instructors, but an instructor has nowhere to log in and nothing to build. Phase 3 of the plan is "Course management": the Instructor portal with its login screens, the course builder (sections and lessons with YouTube videos), and the admin approve/publish step. REQ-INS-001, REQ-INS-002 and REQ-ADM-004 are one-line drafts; this file turns the Phase 3 part of them into testable rules.

## What is in Phase 3 and what waits

| In Phase 3 | Waits for a later phase (stays draft) |
|---|---|
| Instructor portal login screens (password, 2FA, first-time 2FA setup, forgot/reset/set/change password, logout), 30-minute idle logout | PDF resources and any other file upload (REQ-INS-002 second half). Needs Hetzner Object Storage and a malware scanner (REQ-GLB-SEC-007); done as its own step |
| "My courses" list; create, edit and delete (draft only) a course: title, short summary, description (plain text) | Course image / thumbnail (also a file upload) |
| Sections and lessons: add, rename, delete, change order by drag-and-drop (and with up/down buttons) | Price, categories, levels (price needs payments, REQ-API-004 still open) |
| A lesson has a title, a YouTube video (link or ID; only the 11-character ID is stored) and optional plain-text notes | Students seeing courses, enrolling, watching (Phase 4) |
| Video preview for the instructor inside the portal (`youtube-nocookie.com`) | Quiz, assignment, grading (Phase 5); Q&A, announcements, student progress (REQ-INS-003 to 007) |
| Submit a course for review; admin approves (published) or sends it back with a reason; admin can unpublish | Emails to the instructor about review results (notifications phase) |
| Admin portal: course list by status, read-only course view with video preview, approve / send back / unpublish | More than one instructor per course; admin moving a course to another instructor |

## Options for publishing

1. **Admin approval (chosen).** The instructor submits; an Admin or Super Admin approves before students can ever see it. Matches the plan ("course approve/publish" is an admin job).
2. Instructor publishes alone. Faster, but nobody checks content before students see it.

## Options for editing a published course

1. **Edits go live at once (chosen).** The instructor can keep adding and fixing lessons in a published course (new videos are added often). Every change is in the audit log, and an admin can unpublish at any time.
2. Every edit needs approval again. Safer content control, but slow for daily lesson additions and needs a "draft copy" of the course, which is a lot more work.

## Choices made with defaults (owner can change)

| Question | Default in the requirement |
|---|---|
| Portal language | English for all portals (owner, 2026-12-18). All screen text sits in one file per portal so another language can be added later. |
| Who owns a course | The instructor who created it. Only that instructor can change it. Admins can see every course but do not edit its content. |
| Description format | Plain text with line breaks (no rich text, so nothing to sanitize and no HTML is ever rendered). |
| Limits *(settings)* | Title 3 to 150 characters, summary up to 300, description up to 5,000, lesson notes up to 5,000. At most 30 sections per course and 300 lessons per course. At most 50 courses per instructor. |
| Video | Instructor pastes a YouTube link (`youtube.com/watch?v=`, `youtu.be/`, `youtube.com/embed/`, `youtube.com/shorts/`, `youtube-nocookie.com/embed/`) or the bare ID. Only the 11-character ID is stored. A lesson may have no video yet, but a course can only be submitted when every lesson has one. |
| Submitting | Needs at least 1 section and 1 lesson, and every lesson has a video. While waiting for review the course cannot be edited (so the admin reviews what will be published). |
| Delete | An instructor can delete a course only while it was never published (soft delete). Sections and lessons can be deleted any time (soft delete). A published course is taken down by an admin with "unpublish". |
| Send back / unpublish | Needs a reason (up to 500 characters), shown to the instructor. |
| Who sees the video ID | Only the course's instructor and admins in this phase. Students get it in Phase 4, only when enrolled (REQ-GLB-004). |
| Write limit | 120 course changes per minute per instructor *(setting)*. |

## Security impact

Touches REQ-GLB-SEC-002 to 006, 008, 012. New inputs: course, section and lesson forms, video links, reorder lists. New stored data: courses, sections, lessons (titles, plain text, YouTube IDs), review reasons. Ownership is checked on the server for every request: an instructor asking for another instructor's course gets "not found", the same as a missing one. The video ID is never in a public response. Every instructor and admin change writes an audit entry. No files are stored in this phase.

## Decision

Options 1 and 1 above, with the defaults in the table. Approved by merging the `req:` PR.
