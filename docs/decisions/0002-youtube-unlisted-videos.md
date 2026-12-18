# 0002: Course videos on YouTube (unlisted)

- **Status:** accepted
- **Date:** 2026-12-18
- **Requirement:** REQ-GLB-004, REQ-GLB-SEC-008

## Context

Serving video ourselves to thousands of students is expensive and heavy on servers.

## Decision

Videos are uploaded to YouTube as unlisted. The database stores only the video ID. The API gives the ID only to logged-in, enrolled students; the player is the `youtube-nocookie.com` embed with a student watermark overlay.

## Consequences

- Near-zero video bandwidth cost; our servers only serve the API.
- Known risk accepted by owner: anyone who extracts an unlisted link can share it, and YouTube cannot fully prevent this. A paid host (Bunny Stream, Cloudflare Stream, etc.) remains a later option, needing only a new player and a new video field.
