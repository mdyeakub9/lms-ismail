# 0004: Portal redesign

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner ("make it professional and beautiful, bring design and components from Mobbin"), 2026-12-24
- **Apps affected:** admin, instructor (and `packages/ui`). Student and landing follow the same look when they are built.
- **Resulting REQ IDs:** REQ-GLB-010, REQ-ADM-023, REQ-INS-015

## Problem

The Admin and Instructor portals work, but they look plain: a dark side menu without icons, bordered boxes inside boxes, and large red buttons on every row of the course builder. Both apps also keep their own copy of the same CSS and form components.

Design preview (7 boards: log in, dashboard, students, course review, my courses, course builder, components): https://claude.ai/artifact/DFiXD8y8o2LqPPPciuuTF5

## Options

1. **New shared look (proposed).** Same screens, fields and actions as today, new layout and components.
2. Only change colours and spacing in the current CSS. Quicker, but the course builder and the lists stay hard to scan.
3. Adopt a ready-made component library. More components at once, but a large dependency and a generic look.

## What changes in option 1

| Part | Today | New | Pattern seen on Mobbin |
|---|---|---|---|
| Side menu | Dark, text only | Light, with icons and the person at the bottom | [Uxcel](https://mobbin.com/screens/aaee66c9-fc17-4d45-a752-f42765d907fa), [Bonsai](https://mobbin.com/screens/ff304a8b-1bbb-4dc7-86b8-1a6c53f7d868) |
| Dashboard | Six equal boxes | Total and a status bar for students and for instructors, then shortcuts to existing pages | [Bonsai](https://mobbin.com/screens/ff304a8b-1bbb-4dc7-86b8-1a6c53f7d868) |
| People lists | Table with a status dropdown | Initials, name and email together, status as tabs | [Uxcel](https://mobbin.com/screens/aaee66c9-fc17-4d45-a752-f42765d907fa), [Clerk](https://mobbin.com/screens/489a3e32-c494-4f43-bffb-7ddc46d4abd5) |
| My courses | Table | Cards with a drawn cover (picked by the app, not an upload) | [Teachable](https://mobbin.com/screens/633c43c4-5840-452d-8294-f05383e4102c) |
| Course builder | Red and white buttons on each row | Quiet icon buttons, and a "Ready for review?" list at the side | [Podia](https://mobbin.com/screens/6cd189d0-8a3c-4a66-991d-58d8ed272948), [Circle](https://mobbin.com/screens/70a12b7d-e814-40a9-a0ea-8acfd4a42dce) |
| Log in | Small box on grey | Form beside an illustration | [SchoolAI](https://mobbin.com/screens/15a164e9-3509-4456-94b4-ef729012622f) |

Layout patterns only were taken from these products. The colours, drawings and components are our own.

- Shared components (buttons, status badges, fields, messages, tabs, icons) move to `packages/ui`, which stays presentational.
- Colours: brand green `#0E5A4A`, saffron `#F4B740` for things that need attention, white and a very light ground.
- Every delete still asks for confirmation. The up/down buttons stay beside drag-and-drop, so the keyboard keeps working.
- Text contrast is at least 4.5:1, and buttons are at least 44 px high.

## Not part of this

No new data, fields, endpoints or roles. No course image upload. No income or active-course numbers on the dashboard. No dark theme.

## Security impact

No API change. The Content-Security-Policy of both portals stays as it is (REQ-GLB-SEC-002). It allows fonts only from our own origin, so the Figtree font is served by each app and not loaded from Google. That needs one new dependency, the font package. The access token, idle logout and 2FA steps are not touched.

## Order of work

PRs #14, #15 and #16 change the same screens and should be merged first. Then: `req:` PR, `packages/ui` with the Admin portal, then the Instructor portal.

## Decision

Option 1. The owner chose it on 2026-12-24 after seeing the preview.
