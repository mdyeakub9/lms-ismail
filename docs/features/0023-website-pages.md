# 0023: Services, Team and Contact us pages on the website

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner ("landing page e Home page, Services, Team, Contact us ey page gula hobe. Hero button e hobe: Buy our course, Register dakhil with us. something erokom hobe"), 2027-01-01
- **Apps affected:** landing, admin, api
- **Resulting REQ IDs:** REQ-LND-020, REQ-ADM-036, REQ-API-037

## Problem

The website is one long home page with links to courses, notices, about and contact. The owner wants a clear menu with four pages, and a banner whose two buttons name what is sold.

## Options

1. **Four pages, filled from the website builder (proposed).** The services page shows the sections that exist already, so the admin writes them once. Only the team is new content.
2. A separate editor for every page. More freedom, but the services would have to be kept the same in two places.

## How it works

- Menu: Home, Services, Team, Contact us. Courses, notices and about keep their pages and can be added to the menu.
- Banner: "Buy our course" leads to the courses, where the price and the way to enroll are. "Register for Dakhil with us" leads to the services page, where the registration is the first card.
- Team: name, role and a short text for each person. The admin fills this in; the website never shows made-up people. Each can have a photo; without one the card shows the first letters of the name.
- A page without content is not in the menu, as before. So Team appears with the first member, and Contact us with the first contact detail.

## Not part of this

- A contact form.
- The logo and the site name: separate work on the look.
- Buying the registration: feature 0018.

## Security impact

- The new fields are plain text with length limits in the Zod schemas. Unknown fields are refused.
- The names of the team are public. Only an admin can add them.
- Photos go the same way as course covers (0015): checked, scanned, redrawn, and made small (about 20 KB, at most 50 KB) and kept in a private folder on our own server under a random name. Uploads stay refused on a server without file storage and malware scanner.
- Security headers do not change.

## Decision

Option 1. The owner asked for it on 2027-01-01 and left the exact words and details open.
