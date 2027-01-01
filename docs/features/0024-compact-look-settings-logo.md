# 0024: Compact look, Settings and the logo

- **Status:** agreed
- **Started by / date:** owner, 2027-01-01
- **Apps affected:** admin, instructor, student; landing (logo mark only)
- **Resulting REQ IDs:** REQ-GLB-010 (changed), REQ-ADM-027

## Problem

The side menu has too many parts, the pages have too much empty space, and the whole page scrolls together with the menu and the logo. Long lists only have "newer" and "older". There is no real logo yet.

## Options

1. Keep the menu groups and let people fold them: the menu stays long.
2. One short menu, with the pages that are needed less often under "Settings".

## Security impact

- No new data, inputs or endpoints. Who may open which page does not change, and the API keeps checking it.
- The security headers stay as they are; the logo is drawn in the page and served from our own origin.

## Decision

Option 2, together with a compact size, a fixed menu, thin scrollbars, page numbers and the "QawmianDakhil" logo.
