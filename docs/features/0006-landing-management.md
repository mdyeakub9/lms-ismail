# 0006: Landing page management

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner ("landing page manage korar jonno alada module banaba"), 2026-12-24
- **Apps affected:** api, admin, landing
- **Resulting REQ IDs:** REQ-API-030 to 032, REQ-ADM-030 to 031, REQ-LND-008 to 015

## Problem

The public website is still an empty page, and there is no way to change its text without changing code. The owner wants a separate module to manage it.

## Options

1. **Fixed page, editable content (proposed).** The website has a fixed, designed layout. Admins change its texts, contact details, search-engine texts and notices in the Admin portal. Published courses appear by themselves.
2. A free page builder (drag blocks, custom HTML). More freedom, but much more to build and a larger attack surface.
3. An external CMS. Another system with its own logins and hosting to secure.

## How it works

- **Website texts:** site name, headline, subtitle, button text, about text, contact details, and the title and description for search engines. An admin saves a draft, and visitors see the change only after "Publish".
- **Notices:** each notice is a draft or published, and can be edited, unpublished or deleted.
- **Courses:** the website lists every course with status "published" (REQ-ADM-022). Visitors see what a course contains (section and lesson titles), but never a video or the lesson notes. Those need a login and enrollment (feature 0005).
- **Order of work:** API, then Admin portal and website.

## Not part of this

- Price on the course page: comes with payments (feature 0007).
- Images and logo upload: needs file storage and a malware scan first (REQ-GLB-SEC-007).
- Contact form, course categories, page builder, more languages.

## Security impact

- New public, read-only endpoints: only published data, only the fields the website shows, rate limited (REQ-GLB-SEC-003, 005, 008).
- New admin inputs: plain text only, checked with Zod, never shown as HTML (REQ-GLB-SEC-006). Every change is in the audit log (REQ-GLB-SEC-012).
- The website gets a strict Content-Security-Policy (REQ-GLB-SEC-002).

## Decision

Option 1. On 2026-12-24 the owner asked for the module and handed over building, merging and the detailed choices, to be checked by the owner afterwards.
