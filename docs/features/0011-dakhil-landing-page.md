# 0011: Landing page for Dakhil 2027 students

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner ("landing page ta ami aro nice design korte chai", "amader landing page e ekhon sudu Dhakil-27 studentder ke course korabo tader sob subject"), 2026-12-25
- **Apps affected:** landing, admin, api
- **Resulting REQ IDs:** REQ-LND-017, REQ-ADM-033, REQ-API-034

## Problem

The owner finds the current design not professional enough and wants the tone of current SaaS landing pages: simple, but the best one possible. For now the website is only for students of the Dakhil exam 2027, with all their subjects. The current page says neither.

## Options

1. **New design with two new section types (proposed).** A banner with a real photo of Darul Uloom Deoband, a section that lists all subjects in groups, and a section with pictures of the Student portal. Everything stays editable in the website builder.
2. Only change the texts in the builder. The page would still look the same, and there is no section that can show subjects.

10 Minute School was looked at for its order (who it is for, subjects, courses, how it works, questions). Nothing is copied from it.

## How it works

- The page in order: photo banner, subjects, newest courses, pictures of the Student portal, four steps, questions and answers, notices, about, contact, call to action.
- The pictures of the Student portal are drawn by the website itself with example data. They are not screenshots, so they stay sharp and load fast.
- Course cards show the same kind of photos as the Student portal, with the photographers named as the licence asks.
- A new installation starts with this page. An admin who already published other texts keeps them, gets the new look at once, and can load the ready-made page into the draft with one button.

## Not part of this

- Numbers of students, exam results or student opinions: there are none yet, so the ready-made page has none. The admin can add these sections when they are true.
- Photo upload: needs file storage and a malware scan first (REQ-GLB-SEC-007).
- A Bangla website: the screens are in English (REQ-GLB-009). The admin can type Bangla texts in the builder.

## Security impact

- The new section types have their own Zod schemas with fixed fields and limits. Pictures are picked from a fixed list; no address can be typed in.
- Security headers do not change. The font and the photos come from our own origin.

## Decision

Option 1. The owner asked for it on 2026-12-25 and left the detailed choices open.
