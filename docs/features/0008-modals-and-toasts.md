# 0008: Modals for actions, toasts for messages

- **Status:** agreed (owner, 2026-12-24)
- **Started by / date:** owner, 2026-12-24
- **Apps affected:** admin / instructor / student
- **Resulting REQ IDs:** REQ-GLB-011

## Problem

Forms and "are you sure?" questions open in the middle of the page and push the rest around. Messages like "Saved" appear at the top of the page, where a person who scrolled down does not see them.

## Options

1. **Modals and toasts, shared by all portals.** An action opens in a window over the page. Its result shows as a short message in the corner, wherever the person is on the page.
2. Keep forms and messages in the page. Nothing to build, but the problem stays.

## Security impact

None. The same API calls with the same checks. No new data, input or dependency. The security headers stay as they are.

## Decision

Option 1, asked for by the owner: "action gular jonno tumi modal use koiro and message gula dewar jonno toast use koiro".

- A page that is one whole task stays a page: login and password pages, the course builder, the CSV import with its list of wrong lines, and the student's payment page.
- The full-page size of the modal is for work that needs the whole screen, such as designing the website.
- A mistake in a modal's form is shown in the modal, next to what has to be corrected.
