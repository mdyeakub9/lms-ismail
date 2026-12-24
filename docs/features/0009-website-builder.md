# 0009: Website builder

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner ("website er feature e landing page builder er moto banaw sob section jate manage kora jay ekhan theke"), 2026-12-24
- **Apps affected:** api, admin, landing
- **Resulting REQ IDs:** REQ-ADM-032, REQ-API-033, REQ-LND-016

## Problem

The "Website" page (feature 0006) is one long form for the texts of a fixed home page. The owner wants to manage every section of the home page there, like in a landing page builder, in a full-page modal used only for designing the website.

## Options

1. **Builder with ready-made sections (proposed).** The admin adds, orders, hides and removes sections of known types, fills in their texts and picks a background and a colour theme. A live preview shows the real website design.
2. A free builder: any element anywhere, custom HTML and CSS. The page is easy to break on phones, and custom HTML is an XSS risk (REQ-GLB-SEC-006).

## How it works

- "Website" in the menu opens a full-page modal: the sections on the left, the live preview beside them, "Save draft" and "Publish" at the top.
- A click on a section, in the list or in the preview, opens its settings.
- The preview is drawn with the same components as the public website (`packages/ui/src/website`), so it looks the same. It runs inside the Admin portal in an empty frame: the public website does not need to allow framing, and its security headers stay as they are.
- What the website shows today becomes the first set of sections. Texts that are already saved or published are kept.

## Not part of this

- Images, logo and video in sections: need file storage and a malware scan first (REQ-GLB-SEC-007).
- More pages, custom HTML or CSS, links to other websites, contact form, more languages.

## Security impact

- Same access as before: Admin and Super Admin, with an audit entry for every save and publish.
- Every section type has its own Zod schema with fixed fields and limits; unknown types and fields are refused. Plain text only.
- Button targets are picked from a fixed list, so no address can be typed in.
- A hidden section is never sent to visitors.

## Decision

Option 1. The owner asked for it on 2026-12-24 and left the detailed choices open.
