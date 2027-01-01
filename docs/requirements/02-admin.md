# 02 — Admin portal (apps/admin)

Also read [00-global.md](00-global.md): every `REQ-GLB` and `REQ-GLB-SEC` requirement applies here.

REQ-ADM-001 to 011 are one-line `draft` items copied from the plan doc. **A draft may not be built.** The Phase 2 part of them is detailed and approved as REQ-ADM-012 to 020 below; the rest stays draft until a later `req:` PR.

### REQ-ADM-001: Dashboard (student count, income, active courses)

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-002: Student management (add, bulk CSV import, block/unblock, admission, fees)

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-003: Instructor management

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-004: Course approve and publish

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-005: Payments and refunds

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-006: Notices and announcements

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-007: Report export

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-008: Roles and permissions

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-009: Audit log viewer

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-010: Site settings

- **Status:** draft
- **Source:** plan doc, 2026-12-18

### REQ-ADM-011: View a student's portal as read-only ("view as", audited)

- **Status:** draft
- **Source:** plan doc, 2026-12-18

## Phase 2: Admin core (REQ-ADM-012 to 020)

All of these are `approved` together. Details and choices: [docs/features/0002-admin-core-phase-2.md](../features/0002-admin-core-phase-2.md). The API rules for them are REQ-API-016 to 018 in [05-api.md](05-api.md). The portal only hides what the API already refuses; every rule is checked on the server.

### REQ-ADM-012: Admin portal login screens

- **Status:** approved
- **Source:** REQ-API-002 ("login screens come in later phases"), plan doc phase 2

**Acceptance criteria**
- [ ] Login page: email + password, always for the `admin` portal. Any failure shows one generic message.
- [ ] Second step, only if the user has 2FA on: 6-digit code from the authenticator app, or a recovery code. Without 2FA the password alone logs in.
- [ ] Account page: switch 2FA on (shows the QR code and the secret, asks for a code, then shows the 10 recovery codes once with a clear "save these now" message) or off (needs password and a code).
- [ ] The QR code is drawn in the browser; the secret is never sent to any other website.
- [ ] "Forgot password" page and the `/reset-password` page that the reset email links to.
- [ ] `/set-password` page that the invitation email (REQ-API-017) links to.
- [ ] "Change password" page (needs the current password).
- [ ] "Log out" and "Log out on all devices".
- [ ] The access token is kept only in memory (never in localStorage or sessionStorage). Reloading the page uses the refresh cookie; if that fails, the login page is shown.
- [ ] After 30 minutes without activity the portal logs out by itself.
- [ ] Only SUPER_ADMIN and ADMIN can get in (the API refuses other roles).

### REQ-ADM-013: Admin portal security headers

- **Status:** approved
- **Source:** REQ-GLB-SEC-002 ("frontends send the same security headers")

**Acceptance criteria**
- [ ] The portal is served with: a strict Content-Security-Policy (scripts only from our own origin, API calls only to the API origin, no inline scripts), `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, HSTS.
- [ ] No `dangerouslySetInnerHTML` anywhere (lint rule).
- [ ] The built files contain no secret; only the public API address is configured.

### REQ-ADM-014: Dashboard (Phase 2 part of REQ-ADM-001)

- **Status:** approved
- **Source:** REQ-ADM-001

**Acceptance criteria**
- [ ] Home page shows: number of students (active / blocked / waiting for password) and number of instructors (active / blocked).
- [ ] Income and active-course numbers are not shown yet (they come with payments and courses).

### REQ-ADM-015: Student list and details (Phase 2 part of REQ-ADM-002)

- **Status:** approved
- **Source:** REQ-ADM-002

**Acceptance criteria**
- [ ] List of students, 25 per page, newest first.
- [ ] Search by part of name or email; filter by status (active, blocked, waiting for password).
- [ ] Each row: name, email, status, email confirmed or not, 2FA on or off, created date.
- [ ] Details page of one student with the same fields and the block / unblock / re-send invite buttons.

### REQ-ADM-016: Add a student or instructor by invitation

- **Status:** approved
- **Source:** REQ-ADM-002, REQ-ADM-003

**Acceptance criteria**
- [ ] Form with name and email. The new account gets the role of the page it was made on (student or instructor) and no password.
- [ ] The person gets an invitation email with a "set your password" link (REQ-API-017).
- [ ] If the email already has an account, the form says so (only admins see this).
- [ ] "Re-send invite" for an account that has not set its password yet.

### REQ-ADM-017: Bulk student import from CSV

- **Status:** approved
- **Source:** REQ-ADM-002

**Acceptance criteria**
- [ ] Upload a `.csv` file with the header `name,email`; at most 500 rows and 1 MB.
- [ ] Every row is checked first. If any row is wrong, nothing is created and the page lists each wrong row with its line number and the reason.
- [ ] Emails that already have an account, and emails repeated inside the file, are skipped and listed.
- [ ] After import the page shows how many students were created and skipped; each new student gets an invitation email.
- [ ] A downloadable example file shows the format.

### REQ-ADM-018: Instructor list and admin accounts (Phase 2 part of REQ-ADM-003 and REQ-ADM-008)

- **Status:** approved
- **Source:** REQ-ADM-003, REQ-ADM-008, plan doc ("Super Admin: admin তৈরি")

**Acceptance criteria**
- [ ] Instructor list and details pages, same as REQ-ADM-015 (search, status filter, 25 per page).
- [ ] Admin list and "add admin" (by invitation) are shown only to the Super Admin.
- [ ] An Admin cannot see or use the admin pages; the API refuses it too.

### REQ-ADM-019: Block and unblock

- **Status:** approved
- **Source:** REQ-ADM-002 ("ব্লক"), REQ-ADM-003

**Acceptance criteria**
- [ ] Block and unblock buttons ask for confirmation and take an optional reason (up to 500 characters).
- [ ] Admin can block or unblock students and instructors. Super Admin can also block or unblock admins.
- [ ] Nobody can block themselves, and no Super Admin can be blocked from the portal.
- [ ] A blocked person is logged out everywhere at once and cannot log in until unblocked.

### REQ-ADM-020: Audit log viewer (Phase 2 part of REQ-ADM-009)

- **Status:** approved
- **Source:** REQ-ADM-009, REQ-GLB-SEC-012

**Acceptance criteria**
- [ ] Only the Super Admin can open it.
- [ ] Shows when, what, who did it, who it was done to, and IP; 50 per page, newest first.
- [ ] Filter by action, by person (actor or target) and by date range.
- [ ] Read only: nothing can be changed or deleted from here.

## Phase 3: course review (REQ-ADM-021 to 022)

`approved` together with REQ-INS-008 to 014. Details: [docs/features/0003-course-management-phase-3.md](../features/0003-course-management-phase-3.md). API rules: REQ-API-021.

### REQ-ADM-021: Course list and read-only course view (Phase 3 part of REQ-ADM-004)

- **Status:** approved
- **Source:** REQ-ADM-004

**Acceptance criteria**
- [ ] Admin and Super Admin see a list of all courses, 25 per page, with title, status, number of subjects, instructors and lessons, and last change date.
- [ ] Search by part of the title; filter by status and by instructor.
- [ ] Course page shows the details, sections and lessons in order, with the video preview (`youtube-nocookie.com`). Admins change the course and its subjects (REQ-ADM-090, 091); sections and lessons are changed only by the instructors of the subject.
- [ ] The dashboard (REQ-ADM-014) also shows the number of draft and published courses.

### REQ-ADM-022: Approve, send back and unpublish (Phase 3 part of REQ-ADM-004)

- **Status:** dropped (owner, 2026-12-30; replaced by REQ-ADM-091 as soon as those are built)
- **Source:** REQ-ADM-004 ("course approve and publish")

**Acceptance criteria**
- [ ] On a course waiting for review: "Approve" makes it published; "Send back" needs a reason (up to 500 characters) and returns it to the instructor.
- [ ] On a published course: "Unpublish" needs a reason (up to 500 characters).
- [ ] Every button asks for confirmation. Each action is in the audit log with the admin, the course and the reason.
- [ ] Students see a published course as described in REQ-STU-012 to 014 (Phase 4).

## Courses, subjects and their instructors (REQ-ADM-090 to 092)

`approved` together with REQ-API-090 to 093, REQ-INS-090 to 091 and REQ-STU-090. Details: [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md).

### REQ-ADM-090: Create a course and its subjects

- **Status:** approved
- **Source:** owner, 2026-12-30 ("admin course create korbe and subject create korbe shekhane instructor ke invite korbe tokhon instructor sey course e video dite parbe", "ekadhik instructor o thakte pare"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

A course, for example "Dakhil-2027", holds subjects, for example Arabic, Bangla and ICT. A subject holds sections, and a section holds lessons.

**Acceptance criteria**
- [ ] Admin and Super Admin create a course: title (3 to 150 characters), short summary (up to 300), description (plain text, up to 5,000). It starts as a draft. They can change these later.
- [ ] On the course page they add, rename and delete subjects (name 1 to 100 characters) and change their order by drag-and-drop or up/down buttons. Two subjects of one course cannot have the same name. At most 20 subjects per course *(setting)*.
- [ ] Deleting a subject that has lessons asks for confirmation, names how many lessons go with it, and deletes them too.
- [ ] The course page lists the subjects with their instructors and their number of sections and lessons, and opens one subject at a time with its sections, lessons and video preview.
- [ ] There is no price, payment or enrollment for a single subject; these stay on the course.

### REQ-ADM-091: Publish, unpublish and delete a course

- **Status:** approved
- **Source:** owner, 2026-12-30 ("admin course create korbe and subject create korbe shekhane instructor ke invite korbe tokhon instructor sey course e video dite parbe", "ekadhik instructor o thakte pare"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

**Acceptance criteria**
- [ ] Admin and Super Admin publish a draft or unpublished course when at least one subject has a lesson and every lesson has a video. Otherwise the page lists what is missing. Subjects without lessons are allowed.
- [ ] Unpublish needs a reason (up to 500 characters). A course that was never published can be deleted (soft delete).
- [ ] Each of these asks for confirmation and is in the audit log with the admin and the course.
- [ ] There is no review step any more, so no page counts or lists courses waiting for review (this also ends that part of the dashboard): what an instructor adds to a published course is live at once, and is in the audit log.

### REQ-ADM-092: Invite instructors to a subject

- **Status:** approved
- **Source:** owner, 2026-12-30 ("admin course create korbe and subject create korbe shekhane instructor ke invite korbe tokhon instructor sey course e video dite parbe", "ekadhik instructor o thakte pare"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

**Acceptance criteria**
- [ ] For each subject the admin adds one or more instructors, and can add the same instructor to several subjects or, in one step, to all subjects of the course. At most 10 instructors per subject *(setting)*.
- [ ] The admin picks an existing instructor by name or email, or types the name and email of a new one. A new one gets the invitation of REQ-ADM-016; an existing one gets an email that names the course and the subject.
- [ ] The instructor can work in the subject at once, or as soon as the password is set. Nothing has to be accepted.
- [ ] An email that belongs to a student or an admin is refused with a clear message.
- [ ] The admin can remove an instructor from a subject after a confirmation. The instructor loses access at the next request; the lessons stay.
- [ ] The details page of an instructor lists the subjects of that instructor. Each add and remove is in the audit log.

## Landing page management (REQ-ADM-030 to 032)

Details: [docs/features/0006-landing-management.md](../features/0006-landing-management.md). API rules: REQ-API-031.

### REQ-ADM-030: Edit and publish the website texts

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md)

For Admin and Super Admin.

**Acceptance criteria**
- [ ] A "Website" page with a form for: site name (up to 60 characters), headline (120), subtitle (300), button text (40), about text (5000), contact email, phone and address (300), and the title (70) and description (160) for search engines.
- [ ] Site name, headline, button text and search-engine title are required; the rest may be empty.
- [ ] "Save draft" does not change the public website. "Publish" asks for confirmation and makes the saved draft public.
- [ ] The page says whether there are unpublished changes and when the website was last published.
- [ ] If another admin changed the texts in the meantime, the page says so and nothing is overwritten.

### REQ-ADM-031: Manage notices

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0006-landing-management.md](../features/0006-landing-management.md); REQ-ADM-006 (the public website part)

For Admin and Super Admin.

**Acceptance criteria**
- [ ] List of notices, 25 per page, newest first, with title, status (draft or published) and dates.
- [ ] Add and edit a notice: title (up to 150 characters) and text (up to 5000 characters). A new notice is a draft.
- [ ] Publish, unpublish and delete ask for confirmation. Changing a published notice changes the website directly.

### REQ-ADM-032: Website builder

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0009-website-builder.md](../features/0009-website-builder.md)

For Admin and Super Admin. Replaces the form of REQ-ADM-030; its rules for draft, publish and two admins at once stay.

**Acceptance criteria**
- [ ] "Website" opens a full-page modal used only for designing the website: the parts of the page on one side, a live preview beside them, "Save draft", "Publish" and close at the top. On a phone, editing and preview are two tabs.
- [ ] The home page is a list of up to 20 sections. A section can be added, moved (by dragging and with buttons), hidden, shown, duplicated and removed. Removing asks for confirmation.
- [ ] Section types: top banner, courses, notices, about, contact, text, advantages (icon, title and text; up to 6), steps (up to 6), numbers (up to 4), student opinions (up to 6), questions and answers (up to 12), and call to action. The first five can be used once each.
- [ ] Every section has a title and one of three backgrounds (white, light, dark). The banner has two layouts (with drawing, centred). Buttons lead to one of: register, log in, courses, notices, about, contact.
- [ ] Also editable: site name, which page links the menu shows, footer text, one of five colour themes, the about text, the contact details, and the title and description for search engines, with the limits of REQ-ADM-030.
- [ ] The preview shows changes while typing, in desktop and phone width, with the published courses and notices. A click on a part of the preview opens its settings. Links in the preview do nothing.
- [ ] A text that is missing or not valid is named, and the part that it belongs to opens. Closing with unsaved changes asks first.

### REQ-ADM-033: Subjects, portal pictures and the ready-made page

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0011-dakhil-landing-page.md](../features/0011-dakhil-landing-page.md)

Adds to the website builder of REQ-ADM-032.

**Acceptance criteria**
- [ ] Two more section types: subjects (up to 4 groups, each with a title and one subject on each line) and pictures of the Student portal (up to 4, each picked from a fixed list, with a title and a text).
- [ ] The banner has a short text above its title that may stay empty. Its layouts are "with photo" and "centred"; the layout with a drawing is gone.
- [ ] "Use the ready-made page" replaces the sections of the draft with the page of REQ-LND-017. It asks first, and visitors see nothing of it until the admin publishes.

### REQ-ADM-034: Review videos in the website builder

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0016-review-videos.md](../features/0016-review-videos.md)

**Acceptance criteria**
- [ ] One more section type: review videos, up to 9. Each has a YouTube link and a name, and may have a detail such as the class or madrasa.
- [ ] The preview shows the picture of the video. Videos do not play in the preview.
- [ ] A link that is not a YouTube video, or a video that is used in a lesson, is refused with a clear message.

### REQ-ADM-035: Services, photos and patterns in the website builder

- **Status:** approved
- **Source:** owner, 2026-12-31; [docs/features/0021-services-and-patterns.md](../features/0021-services-and-patterns.md)

**Acceptance criteria**
- [ ] One more section type, once per page: services. It has a text, up to 4 services (photo, small text, title, text, points, button) and a part for taking them together (title, text, button) that is left out while its title is empty.
- [ ] Photos are chosen from a fixed list: for a service, for each of the three arches of the banner, and for the call to action, which may have none.
- [ ] The banner has a third layout, "photos in arches". Every section has a choice of pattern, or none.
- [ ] A button can lead to the services on the home page.

### REQ-ADM-036: Team and page links in the website builder

- **Status:** approved
- **Source:** owner, 2027-01-01; [docs/features/0023-website-pages.md](../features/0023-website-pages.md)

**Acceptance criteria**
- [ ] One more part of the whole website: the team, with a text and up to 24 members (name, role, text). Members can be added, removed and moved. Each can have a photo that is uploaded, changed or removed here; visitors see the change after publishing. While it is open, the preview shows the team page.
- [ ] The menu links can be switched on and off for services, team, courses, notices, about and contact.
- [ ] "Use the ready-made page" also sets the menu links of REQ-LND-020. Team, contact details and all other settings stay.

## Payments (REQ-ADM-040 to 044)

`approved` together with REQ-API-040 to 045. Details: [docs/features/0007-payments.md](../features/0007-payments.md). This is the first part of REQ-ADM-005.

### REQ-ADM-040: Course price

- **Status:** approved
- **Source:** owner, 2026-12-24 ("payment manage korar jonno feature banabe")

**Acceptance criteria**
- [ ] The course page shows the price ("Not set", "Free" or the amount) and lets an Admin or Super Admin set, change or clear it.
- [ ] The page says that a new price counts only for new payments.

### REQ-ADM-041: Payment list and details

- **Status:** approved
- **Source:** REQ-ADM-005

**Acceptance criteria**
- [ ] List of payments, 25 per page: student, course, amount, method, transaction ID, status, date. Waiting payments are shown first by default, oldest first.
- [ ] Filter by status; search by part of the student's name or email, or by transaction ID.
- [ ] Details page with all fields, the reason, who decided and when, and links to the student and the course.

### REQ-ADM-042: Confirm, reject and refund

- **Status:** approved
- **Source:** REQ-ADM-005 ("payments and refunds")

**Acceptance criteria**
- [ ] On a waiting payment: "Confirm" (the student gets the course) and "Reject" (needs a reason, up to 500 characters, shown to the student).
- [ ] On a confirmed payment: "Refund" needs a reason (up to 500 characters) and says clearly that the money must be sent back by hand and that the student loses access to the course.
- [ ] Every button asks for confirmation. If another admin was faster, the page says so and shows the new status.

### REQ-ADM-043: Record a payment

- **Status:** approved
- **Source:** REQ-ADM-005

**Acceptance criteria**
- [ ] A form to record a payment received outside the portal (for example cash): student, published course, amount (the course price is filled in), method, optional transaction ID.
- [ ] After saving, the payment is confirmed and the student is enrolled. A student who is already enrolled in the course is refused.

### REQ-ADM-044: Payment methods and income

- **Status:** approved
- **Source:** REQ-ADM-001 ("income"), REQ-ADM-005

**Acceptance criteria**
- [ ] The Super Admin can add, edit, order and switch off payment methods (name up to 60 characters, instructions up to 1,000, plain text). An Admin can only read them.
- [ ] The dashboard shows payments waiting, income this month and total income. This replaces the "not shown yet" note about income in REQ-ADM-014.

## Dakhil registration (REQ-ADM-080 to 081)

`approved` together with REQ-API-080, 081 and 083. Details: [docs/features/0018-dakhil-registration.md](../features/0018-dakhil-registration.md).

### REQ-ADM-080: Registration service and its payments

- **Status:** approved
- **Source:** owner, 2026-12-30 ("admin tar payment take accept korbe then se course e access pabe")

**Acceptance criteria**
- [ ] An Admin or Super Admin sets the price and description of the Dakhil registration and opens or closes it.
- [ ] The payment list and the payment page show what was bought: the registration, the course, or both, with the amount of each.
- [ ] Before confirming, the question names everything the student will get. Before refunding, it names everything the student will lose.

### REQ-ADM-081: Registration requests

- **Status:** approved
- **Source:** owner, 2026-12-30 ("dhakil registration service", "kew chaile duita eksathew nite pare")

**Acceptance criteria**
- [ ] List of paid registrations, 25 per page: student, payment date, status. Those in progress come first, oldest first. Filter by status; search by the student's name or email.
- [ ] A page for one registration with the student, the payment, the status and the details of REQ-API-082 once that is approved.
- [ ] "Mark as done" and "Set back to in progress" ask for confirmation.

## Portal redesign (REQ-ADM-023)

### REQ-ADM-023: Admin portal in the shared look

- **Status:** approved
- **Source:** owner, 2026-12-24; [docs/features/0004-portal-redesign.md](../features/0004-portal-redesign.md)

All Admin portal screens use the look of REQ-GLB-010. Every rule in REQ-ADM-012 to 022 still applies.

**Acceptance criteria**
- [ ] Light side menu with an icon for each page, and the person's name, role and "Log out" at the bottom.
- [ ] Log in, 2FA and password pages show the form beside a photo; on a phone the photo is a narrow band above the form.
- [ ] Dashboard: see REQ-ADM-026.
- [ ] Student, instructor and admin lists show initials with name and email together, and the status filter as tabs.
- [ ] The course page shows the lesson and its video beside the lesson list.
- [ ] Every action that asks for confirmation or a reason today still does.

### REQ-ADM-026: Dashboard that shows what is going on

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0013-portal-look-and-dashboard.md](../features/0013-portal-look-and-dashboard.md)

Brings the numbers of REQ-ADM-014, 021 and 044 together on one page. The page adds two things: a chart and a short list of recent payments.

**Acceptance criteria**
- [ ] At the top: number of students, income this month (with the total), published courses (with the number not published yet) and number of instructors. Each opens its list. Buttons to add a student and to import from CSV.
- [ ] A chart of the last 30 days that switches between income and new students, with the sum of the period (REQ-API-028). Pointing at a day shows its value; a screen reader gets the same numbers as a table.
- [ ] "Needs your attention": payments to check, courses not published yet and students who have not used their invitation yet, each with its number and a link to the filtered list.
- [ ] The first five payments of the payments list (REQ-ADM-041: waiting ones first) with student, course, amount, status and date.
- [ ] Students and instructors by status, as a bar and as numbers, each status linking to the filtered list.

### REQ-ADM-027: Settings

- **Status:** approved
- **Source:** owner, 2027-01-01; [docs/features/0024-compact-look-settings-logo.md](../features/0024-compact-look-settings-logo.md)

The menu has Overview, Students, Instructors, Courses, Payments, Registrations and Settings. What is needed less often is under "Settings".

**Acceptance criteria**
- [ ] Settings holds My account, Website, Notices and Payment methods, and for Super Admins also Admins and Audit log, as a row of tabs above the page.
- [ ] Every page keeps its address, and who may open it does not change. The API checks the role as before (REQ-GLB-SEC-004).
- [ ] The website builder still opens full screen; closing it leads back to Settings.

## Phase 4: enrollment (REQ-ADM-024 to 025)

`approved` together with REQ-STU-010 to 015. Details: [docs/features/0005-enrollment-student-portal-phase-4.md](../features/0005-enrollment-student-portal-phase-4.md). API rules: REQ-API-024.

### REQ-ADM-024: Enroll a student and remove them

- **Status:** approved
- **Source:** owner, 2026-12-24; REQ-ADM-002 ("admission")

**Acceptance criteria**
- [ ] The details page of a student lists the courses the student is enrolled in, with the enrollment date.
- [ ] "Enroll in a course": the admin searches the published courses by title and picks one.
- [ ] "Remove" asks for confirmation. The student loses access at the next request; progress is kept.
- [ ] Each action is in the audit log with the admin, the student and the course.

### REQ-ADM-025: Enrolled students of a course

- **Status:** approved
- **Source:** owner, 2026-12-24

**Acceptance criteria**
- [ ] The course page shows how many students are enrolled and lists them, 25 per page, with name, email and enrollment date, each linking to the student's details page.

## Course cover picture (REQ-ADM-070)

Details: [docs/features/0015-course-cover-picture.md](../features/0015-course-cover-picture.md).

### REQ-ADM-070: Own cover picture for a course

- **Status:** approved
- **Source:** owner, 2026-12-25 ("course er tumbnail upload ta missing lagtece"); course details belong to the admins: owner, 2026-12-30

**Acceptance criteria**
- [ ] The course page has a "Cover picture" part that shows the course's own picture. The admin picks a picture in a modal, sees a preview in the shape of the cover, and uploads it. The result is a toast.
- [ ] The modal names the allowed types, the size limit and the best size. A wrong type or a file that is too big is refused before it is sent.
- [ ] The picture can be changed, and removed after a confirmation. On a published course the change is live at once.
- [ ] The course list shows the picture small.
- [ ] When a picture cannot be loaded, a plain cover is shown.
- [ ] The Content-Security-Policy allows pictures only from the portal itself and from the address of our own pictures (REQ-API-070) (REQ-GLB-SEC-002).
