# 04 — Student portal (apps/student)

Also read [00-global.md](00-global.md): every `REQ-GLB` and `REQ-GLB-SEC` requirement applies here.

REQ-STU-001 to 009 are one-line `draft` items copied from the plan doc. **A draft may not be built.** The Phase 4 part of REQ-STU-001 to 003 is detailed and approved as REQ-STU-010 to 015 below; the rest stays draft until a later `req:` PR.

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

## Dakhil registration (REQ-STU-080 to 081)

REQ-STU-080 is `approved` together with REQ-API-080, 081 and 083; REQ-STU-081 waits for the owner. Details: [docs/features/0018-dakhil-registration.md](../features/0018-dakhil-registration.md).

### REQ-STU-080: Buy the registration, a course, or both

- **Status:** approved
- **Source:** owner, 2026-12-30 ("dhakil registration service", "kew chaile duita eksathew nite pare")

**Acceptance criteria**
- [ ] While the service is open, the student finds the Dakhil registration with its description and price, and can buy it alone or together with one published course that has a price.
- [ ] The payment page of a course offers to add the registration, unless the service is closed or the student already has it.
- [ ] Before paying, the page shows each part with its price, the total, the payment methods with their instructions (for example the bKash number) and the field for the transaction ID. It follows REQ-STU-040 in everything else.
- [ ] After sending, the page says that the payment is waiting for a check and names what the student gets once it is accepted.
- [ ] The student sees the status of their registration: payment being checked, in progress, done, or cancelled.
- [ ] "My payments" shows what each payment was for.

### REQ-STU-081: Fill in the registration details

- **Status:** draft (waiting for owner: which details are asked)
- **Source:** owner, 2026-12-30 ("dhakil registration service", "kew chaile duita eksathew nite pare")

**Acceptance criteria**
- [ ] The student fills in the details of REQ-API-082 before paying, and can read them later.

## Phase 4: Student portal (REQ-STU-010 to 015)

All of these are `approved` together. Details and choices: [docs/features/0005-enrollment-student-portal-phase-4.md](../features/0005-enrollment-student-portal-phase-4.md). The API rules for them are REQ-API-023 to 026 in [05-api.md](05-api.md). The portal only hides what the API already refuses; every rule is checked on the server.

### REQ-STU-010: Student portal login screens

- **Status:** approved
- **Source:** REQ-API-002 ("login screens come in later phases"), REQ-API-008 to 012, 017

**Acceptance criteria**
- [ ] Register page: name, email, password. The answer is the same whether or not the email already has an account.
- [ ] `/verify-email` page that the confirmation email links to, and a way to send the confirmation email again.
- [ ] Login page: email + password, always for the `student` portal. Any failure shows one generic message. If the student has 2FA on: a 6-digit code or a recovery code.
- [ ] "Forgot password" page, the `/reset-password` page from the reset email, and the `/set-password` page from the invitation email (REQ-API-017).
- [ ] Account page: name and email (read only), change password, switch 2FA on (QR code drawn in the browser, recovery codes shown once) or off (needs password and a code), "Log out" and "Log out on all devices".
- [ ] The access token is kept only in memory (never in localStorage or sessionStorage). Reloading the page uses the refresh cookie; if that fails, the login page is shown.
- [ ] Someone who opens a link to a page of the portal while logged out gets that page after logging in.

### REQ-STU-011: Student portal security headers

- **Status:** approved
- **Source:** REQ-GLB-SEC-002 ("frontends send the same security headers")

**Acceptance criteria**
- [ ] Same headers as REQ-INS-009. The only allowed frame source is `https://www.youtube-nocookie.com`.
- [ ] No `dangerouslySetInnerHTML` anywhere (lint rule). The built files contain no secret.

### REQ-STU-012: My courses (Phase 4 part of REQ-STU-001)

- **Status:** approved
- **Source:** REQ-STU-001; owner, 2026-12-24

**Acceptance criteria**
- [ ] The home page lists the courses the student is enrolled in, newest enrollment first, 25 per page, with title, instructor name, lessons completed out of all lessons, and a progress bar.
- [ ] A course that is not published at the moment stays in the list, marked "Not available right now", and cannot be opened.
- [ ] With no courses, the page says so and links to the catalog.

### REQ-STU-013: Course catalog

- **Status:** approved
- **Source:** owner, 2026-12-24 ("student ra enroll korle course dekhte parbe otherwise dekhte parbe na")

**Acceptance criteria**
- [ ] A logged-in student sees all published courses, 25 per page, and can search by part of the title. Courses the student is enrolled in are marked.
- [ ] The page of a course the student is not enrolled in shows title, summary, description, instructor name and the names of its sections and lessons, and says that the lessons open after enrollment. It shows no video and no notes.

### REQ-STU-014: Course page and lesson player (Phase 4 part of REQ-STU-002)

- **Status:** approved
- **Source:** REQ-STU-002, REQ-GLB-004, REQ-GLB-SEC-008

**Acceptance criteria**
- [ ] An enrolled student sees the sections and lessons in order, which lessons are complete, and a button that opens the first lesson that is not complete.
- [ ] The lesson page plays the video with the `youtube-nocookie.com` player and shows the notes as plain text, with links to the previous and next lesson.
- [ ] A watermark with the student's name and email lies over the video and changes place from time to time.
- [ ] Full screen enlarges the video and the watermark together; the player's own full-screen button is off.

### REQ-STU-015: Mark a lesson complete (Phase 4 part of REQ-STU-003)

- **Status:** approved
- **Source:** REQ-STU-003

**Acceptance criteria**
- [ ] On a lesson page the student can mark the lesson complete, and undo it.
- [ ] Progress on the course page and in "My courses" follows at once.

### REQ-STU-090: Subjects of a course

- **Status:** approved
- **Source:** owner, 2026-12-30 ("course name is Dhakil-2027 for example and all subject will be under this like, arabic, bangla, ict etc"); [docs/features/0019-subjects-in-a-course.md](../features/0019-subjects-in-a-course.md)

`approved` together with REQ-API-090 to 093, REQ-INS-090 to 091 and REQ-ADM-090 to 092.

**Acceptance criteria**
- [ ] The course page lists the subjects in order. For an enrolled student each shows lessons completed out of all lessons and a progress bar; the course shows the progress of all subjects together.
- [ ] Opening a subject shows its sections and lessons as in REQ-STU-014 and 016, and a button that opens the first lesson of that subject that is not complete.
- [ ] The "Continue" button of the course opens the next lesson that is not complete in the subject where the student last completed a lesson; if there is none, the first one in the first subject that has one.
- [ ] "Previous" and "Next" on a lesson page stay inside the subject. The lesson page names the subject and leads back to it.
- [ ] Each subject shows the names of its instructors. Where REQ-STU-012, 013 and 016 name the instructor of a course, all instructors of its subjects are named, shortened when there are more than two.
- [ ] A subject without lessons is shown with "Lessons coming soon" and does not count in the progress.
- [ ] A course with one subject shows its sections and lessons directly, without the extra step.
- [ ] A student who is not enrolled sees the subjects with section and lesson names only (REQ-STU-013).
- [ ] The student pays once for the whole course and gets every subject in it, also subjects added later.

### REQ-STU-016: Lesson pictures and a clear difference between done and open

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0010-course-pages.md](../features/0010-course-pages.md)

**Acceptance criteria**
- [ ] On the course page and beside the video, every lesson of an enrolled student shows the picture of its video. Without a picture the lesson still shows and opens.
- [ ] A completed lesson looks clearly different from an open one, not by colour alone: pale picture, tick and the word "Completed". The next lesson to do and the lesson being watched are marked in words too.
- [ ] The course page shows the instructor, the number of sections and lessons, and the progress in percent.
- [ ] A student who is not enrolled sees a lock in place of the picture, and no picture is requested.
- [ ] The lesson page uses the whole window: the video, the lessons beside it (below it on a phone), and the way back to the course. The security headers of REQ-STU-011 stay as they are.

### REQ-STU-017: Continue from the home page

- **Status:** approved
- **Source:** owner, 2026-12-25; [docs/features/0013-portal-look-and-dashboard.md](../features/0013-portal-look-and-dashboard.md)

**Acceptance criteria**
- [ ] Above the list of REQ-STU-012, the home page greets the student by name and shows the next lesson of one course: its picture (REQ-STU-016), name, the course, the progress and a button that opens the lesson.
- [ ] The course is one that is begun but not finished, else one not begun yet, the newest enrollment first. A course that is not available is never chosen. When every course is finished, there is no such card.

### REQ-STU-018: The portal as an app on a phone

- **Status:** approved
- **Source:** owner, 2026-12-30; [docs/features/0017-student-portal-on-phones.md](../features/0017-student-portal-on-phones.md)

Students mostly use the portal on a phone, so there it works like an app. What a student can see and do stays the same as on a computer.

**Acceptance criteria**
- [ ] On a phone the menu is a bar at the bottom with an icon and a short name for each page, at most five. The current page is marked.
- [ ] The main button of a course page ("Continue" or "Pay") stays in reach at the bottom while the page scrolls.
- [ ] Lesson page: held upright, the video stays in view while the page scrolls. "Previous", "Mark as complete" and "Next" are in a bar at the bottom.
- [ ] Course lists are compact rows with the picture on the left. Modals slide up from the bottom. While a page loads, grey blocks show where its content will be. A new page starts at its top.
- [ ] Every screen works from 360 px width, upright and on its side, with no sideways scrolling. Buttons are at least 44 px high, tapping a field does not zoom the page, and nothing lies under the phone's notch or home bar.
- [ ] The portal can be put on the phone's home screen with its own name and icon, and opens there without the browser's address bar. Nothing is stored for offline use, and the security headers of REQ-STU-011 stay as they are.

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

## Course cover picture (REQ-STU-070)

Details: [docs/features/0015-course-cover-picture.md](../features/0015-course-cover-picture.md).

### REQ-STU-070: Own cover pictures in the Student portal

- **Status:** approved
- **Source:** owner, 2026-12-25 ("course er tumbnail upload ta missing lagtece")

**Acceptance criteria**
- [ ] "My courses", the catalog and the course page show the course's own picture when it has one, otherwise the photo of REQ-STU-016.
- [ ] Photographers are named only for the portal's own photos. When a picture cannot be loaded, a plain cover is shown.
- [ ] The Content-Security-Policy allows pictures only from the portal itself and from the address of our own pictures (REQ-API-070) (REQ-GLB-SEC-002).
