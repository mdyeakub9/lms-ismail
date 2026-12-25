# 0015: Own cover picture for a course

- **Status:** agreed (owner, 2026-12-25)
- **Started by / date:** owner, 2026-12-25
- **Apps affected:** api / instructor / student / admin / landing
- **Resulting REQ IDs:** REQ-API-070 to 072, REQ-INS-070, REQ-STU-070, REQ-ADM-070, REQ-LND-070

## Problem

Owner: "course er tumbnail upload ta missing lagtece". Every course shows a photo that the portal picks. An instructor cannot give a course its own picture.

## What it does

The instructor of a course uploads one picture. It is shown wherever the course has a cover today, and to the admin who reviews the course. Without an own picture everything stays as it is.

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
- Only the course's own instructor can upload (REQ-GLB-SEC-005), and not while the course waits for review.
- The portals' Content-Security-Policy allows pictures from one more address: our own bucket, with its path. Scripts, API calls and frames stay as they are.
- New dependency in the API: `sharp`, the usual image library for Node.js, to read and redraw pictures. Writing that ourselves would be less safe.
- New secrets for the API: the key of the bucket. Only names go to `.env.example`.

## Decision

Option 1 for both; see [decision 0005](../decisions/0005-file-storage-and-malware-scan.md). The same storage and scan can later serve PDF files and assignments.

Not part of this: cropping by hand, more than one picture per course, pictures for lessons, uploads by students or admins.
