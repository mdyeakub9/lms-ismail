# 0015: Own cover picture for a course

- **Status:** agreed (owner, 2027-01-01)
- **Started by / date:** owner, 2026-12-25
- **Apps affected:** api / admin / instructor / student / landing
- **Resulting REQ IDs:** REQ-API-070 to 072, REQ-INS-070, REQ-STU-070, REQ-ADM-070, REQ-LND-070

## Problem

Owner: "course er tumbnail upload ta missing lagtece". Every course shows a photo that the portal picks. Nobody can give a course its own picture.

## What it does

An admin uploads one picture for a course. It is shown wherever the course has a cover today. Without an own picture everything stays as it is.

The first draft let the instructor upload it. Since [0019](0019-subjects-in-a-course.md) the course and its details belong to the admins, so the cover does too.

## Options for the storage

1. **A private bucket in Hetzner Object Storage, reached through short-lived links.** This is what REQ-GLB-003 and REQ-GLB-SEC-007 already ask for. Browsers load the pictures straight from the storage, so the API servers do not carry them.
2. Pictures in the database or on the API server. Nothing new to run, but it breaks both requirements.

## Options for the malware scan

1. **ClamAV in our own private network.** Free, and no file leaves our servers. Needs about 1.5 GB of memory.
2. An online scan service. Nothing to run, but every file goes to another company.

## Security impact

- REQ-GLB-SEC-007 in full: type checked by content, size limit, malware scan before anything is stored, new random name, private bucket, short-lived links.
- The API never stores the file it received. It draws the picture again as a new WebP file. That removes hidden data such as the place where a photo was taken, and anything attached to the file.
- If the scanner or the storage does not answer, the upload is refused. Nothing is stored unscanned.
- Only SUPER_ADMIN and ADMIN can upload, from the Admin portal (REQ-GLB-SEC-005).
- The portals' Content-Security-Policy allows pictures from one more address: our own bucket, with its path. Scripts, API calls and frames stay as they are.
- New dependency in the API: `sharp`, the usual image library for Node.js, to read and redraw pictures. Writing that ourselves would be less safe.
- New secrets for the API: the key of the bucket. Only names go to `.env.example`.

## Decision

Option 1 for both; see [decision 0006](../decisions/0006-file-storage-and-malware-scan.md). The same storage and scan can later serve PDF files and assignments.

Not part of this: cropping by hand, more than one picture per course, pictures for lessons, uploads by students or instructors.

## Change on 2027-01-01: small pictures on our own server

Owner: "picuture size komaiya amar server e upload kore daw / doro ekta picute 20kb heigst 50kb".

- Pictures no longer go to a paid storage bucket. They are kept in a private folder on our own server and shown through short-lived signed links of the API, so nobody can list them or guess an address. This replaces option 1 for the storage; REQ-GLB-003 and REQ-GLB-SEC-007 are changed for pictures only. PDF files and assignments still belong in Object Storage.
- Every picture is made about 20 KB, at most 50 KB. Covers are therefore stored as 960 x 540 instead of 1280 x 720. At 50 KB, 1,000 pictures need about 50 MB of disk.
- The folder has to be part of the server's backup.
- With more than one API server, all of them need the same folder, or the pictures move to Object Storage then.
