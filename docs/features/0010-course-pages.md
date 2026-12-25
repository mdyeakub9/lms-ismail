# 0010: Professional course and lesson pages

- **Status:** agreed (owner, 2026-12-25)
- **Started by / date:** owner, 2026-12-25
- **Apps affected:** api / student / instructor
- **Resulting REQ IDs:** REQ-API-027, REQ-STU-016

## Problem

Owner: "design gula professional lagtecena jemon course details page jokhon course korbe tokhon", and "ek ekta video er thumbnail thake oita jate dekha jay tar por jey gula dekha hoice and jeygula dekha hoynai etar modde ekta tofat dekhaitecena". A lesson is only a line of text, and a completed lesson looks almost like an open one.

## Options for the pictures

1. **Our API gets the picture from YouTube and hands it to the enrolled student.** The video ID stays where it is today (only in the answer for one lesson), the portal's security headers do not change, and YouTube does not see who looks at a course.
2. The portal loads the pictures straight from YouTube. Less to build, but the address of a picture contains the video ID, so the course answer would hold every video ID, and the portal would have to allow pictures from another site.

## Security impact

- New endpoint: login, role, enrollment and rate limit as for a lesson. A student who is not enrolled gets "not found".
- New outgoing call from the API, to one fixed address (`i.ytimg.com`) with a checked video ID. Nothing a person types becomes an address. Time limit, size limit, no redirects, JPEG only.
- No new dependency, table or secret. The security headers stay as they are.

## Decision

Option 1. The owner chose the look on 2026-12-25 from pictures of the new pages.

- "Completed" stays what REQ-STU-015 says: the student marks a lesson complete.
- Course pictures are photos that come with the portal, one steady photo per course. Uploading an own picture for a course is not part of this.
- The Instructor portal uses the same photos and the same dark band on its course page (REQ-INS-015). The owner chose this on 2026-12-25 from pictures.
