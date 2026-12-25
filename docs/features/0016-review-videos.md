# 0016: Review videos on the landing page

- **Status:** agreed when the `req:` PR is merged
- **Started by / date:** owner ("landing page review video add korbo 10minute school er moto"), 2026-12-25
- **Apps affected:** landing, admin, api
- **Resulting REQ IDs:** REQ-LND-018, REQ-ADM-034, REQ-API-035

## Problem

The owner wants videos on the landing page in which students talk about the courses, like 10 Minute School has. The website shows no video today, and its security headers allow none.

## Options

1. **YouTube links in the website builder (proposed).** The admin pastes the link of a review video, with the student's name. Course videos are on YouTube already (REQ-GLB-004), so nothing new has to be hosted.
2. Upload video files. Needs file storage, a malware scan and a video host, and slows the page down.

## How it works

- A new section type "Review videos": cards with the video's picture, a play button, the name and a short detail such as the class or madrasa. A click opens the video in a large window on the same page.
- Nothing is loaded from YouTube until a visitor clicks play. The picture of the video comes from our own API, like the lesson pictures (REQ-API-027).
- The ready-made page has the section, but without videos, because there are none yet. Visitors do not see the section until the admin adds the first one.

## Not part of this

- Uploading video files, collecting reviews from students in the portal, star ratings.

## Security impact

- The website's Content-Security-Policy allows one frame address: `https://www.youtube-nocookie.com`, the same as in the portals. All other rules stay.
- The API stores only the 11-character video ID, never an address.
- Lesson videos must stay private (REQ-GLB-004). The API refuses a review video that is also the video of a lesson, so a wrong link cannot make a lesson public.
- The public picture address answers only for videos on the published page.

## Decision

Option 1. The owner asked for it on 2026-12-25 and left the detailed choices open.
