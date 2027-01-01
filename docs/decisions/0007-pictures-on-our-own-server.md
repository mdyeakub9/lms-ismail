# 0007: Small pictures on our own server

- **Status:** accepted
- **Date:** 2027-01-01
- **Requirement:** REQ-GLB-003, REQ-GLB-SEC-007, REQ-API-070, REQ-API-071, REQ-API-037
- **Changes:** the storage part of [0006](0006-file-storage-and-malware-scan.md), for pictures. The malware scan stays as decided there.

## Context

The owner wants uploaded pictures on the own server instead of paid storage, at about 20 KB and at most 50 KB each (2027-01-01).

## Decision

- Pictures are files in one folder of the API, on a Docker volume that outlives a deployment. Not in the database, so its backups stay small and fast.
- The API itself hands them out at `/files`, only for a link it signed for that one picture. A link works for 30 minutes at most. The signing key is derived from `JWT_KEYS`, so there is no extra secret.
- Every picture is redrawn as WebP with the best quality that stays under 20 KB. A photo full of detail may use up to 50 KB, and loses pixels if that is not enough.
- The code for the storage bucket and its local stand-in are removed: nothing else uses them.

## Consequences

- No monthly cost and one service less. 1,000 pictures need at most 50 MB.
- The volume has to be in the backup, next to the database.
- The API carries the picture traffic. Browsers keep a picture, and it has its own request limit.
- The API now keeps files. With a second API server, both need the same folder, or pictures move to Object Storage then.
- PDF files and assignments are not covered: they still belong in Object Storage (REQ-GLB-003).
