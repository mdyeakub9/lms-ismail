# 0013: Modern look for the portals and a better dashboard

- **Status:** agreed
- **Started by / date:** owner, 2026-12-25
- **Apps affected:** admin / instructor / student / api
- **Resulting REQ IDs:** REQ-GLB-010 (changed), REQ-ADM-023 (changed), REQ-ADM-026, REQ-STU-017, REQ-API-028

## Problem

The owner finds the portals not professional enough and the dashboard old-fashioned, and asks for the tone of current SaaS sites: simple, but the best design.

The dashboard shows large boxes with single numbers. It does not show how things develop or what the admin should do next. The student's home page is a plain list, so continuing a lesson takes two extra clicks.

## Options

1. Change only colours and spacing: quick, but the dashboard stays a set of boxes.
2. A new shared look, and a dashboard built around "how is it going" and "what waits for me". The student's home page opens with the next lesson.

## Security impact

- REQ-GLB-SEC-002: the font is served from the portal's own origin; no header changes.
- One addition to an existing admin-only answer: sums per day, without names or payment details. No new input and no new stored data.
- The student's home page uses answers the student can already get; the enrollment check stays in the API.

## Decision

Option 2. References looked at: the dashboards of Vercel, Whop and Featurebase, and the learning pages of Uxcel and Coursera.
