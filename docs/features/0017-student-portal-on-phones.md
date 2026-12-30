# 0017: Student portal that feels like an app on a phone

- **Status:** agreed
- **Started by / date:** owner, 2026-12-30
- **Apps affected:** student
- **Resulting REQ IDs:** REQ-STU-018

## Problem

Students will use the Student portal on their phones. It fits a small screen, but it still behaves like a website: the menu is at the top, and the main button scrolls away.

## Options

1. A separate Android and iOS app: store accounts, reviews, and a second code base to keep safe.
2. The same web portal, built like an app for phones, that can be put on the home screen.

## Security impact

- No new data, inputs or endpoints. The security headers stay as they are.
- No service worker and no offline copies, so no lesson or account data is stored on the phone.
- The watermark over the video stays (REQ-GLB-SEC-008).

## Decision

Option 2. A store app can still follow later and use the same API.
