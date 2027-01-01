# 0021: Our services, real photos and Islamic patterns on the landing page

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner ("landing page take tahole real image use kore islamic bibinno pattern use kore design koro and amader service gula ke sondor babe sajaw. Dhakil registration, dhakil-2027 course. landing page e asle jate kew fire na jay"), 2026-12-31
- **Apps affected:** landing, admin, api
- **Resulting REQ IDs:** REQ-LND-019, REQ-ADM-035, REQ-API-036

## Problem

The landing page (0011) does not say what the owner sells: the Dakhil registration, the Dakhil-2027 course with all its subjects, or both together. A visitor has to find that out. The page also has only one large photo and no Islamic character of its own.

## Options

1. **A services section, photos in arches and a choice of patterns (proposed).** All of it can be changed in the website builder.
2. Only put the services into the existing "Advantages" section. No photos, no buttons, and nothing shows that both can be taken together.

## How it works

- The page opens with a banner that names both services, with three real photos in the shape of a mihrab arch.
- Right below it are the two services as large cards with a photo, a few points and a button, and one band under them for taking both together.
- Each section can have one of four geometric patterns in its background: eight-pointed stars, rosettes, petals or arches. They are line drawings in the colour of the theme, faint enough to read text on.
- To keep visitors on the page: the services come first, every part leads to a next step, and on a phone the two buttons of the banner stay in reach at the bottom of the screen while scrolling. No pop-ups, countdowns or other pressure.
- All photos are real ones, chosen from a fixed list, with the photographers named.

## Questions for the owner (the page works without the answers)

- What exactly does the registration service include? The page says only that we help with the registration. More text can be typed in the builder.
- The prices, and the bKash number. The page does not show them; the student sees them when paying (0007, 0018).

## Not part of this

- Buying the registration. That is feature 0018. Until it is built, the button of the registration leads to creating an account.
- Photo upload: needs file storage and a malware scan first (REQ-GLB-SEC-007).

## Security impact

- The new fields have fixed lists of values and length limits in the Zod schemas. Photos and patterns are picked from a list; no address can be typed in.
- Security headers do not change. Photos and patterns come from our own origin.

## Decision

Option 1. The owner asked for it on 2026-12-31 and left the detailed choices open.
