# 0005: Start on one server with Coolify

- **Status:** proposed (the owner accepts it by merging)
- **Date:** 2027-01-01
- **Requirement:** REQ-GLB-002, REQ-GLB-003, REQ-GLB-SEC-001, REQ-GLB-SEC-009, REQ-GLB-SEC-010
- **Changes:** how [0003](0003-hetzner-hosting.md) is carried out, not its goals

## Context

The owner already runs Coolify on a server and wants all projects there (2027-01-01). [0003](0003-hetzner-hosting.md) describes a load balancer, two or more app servers and separate database servers. That is more than a start needs.

The server has 4 GB of memory, of which about 1.8 GB was free on 2027-01-01, and it also runs other live projects.

## Decision

- All parts run from one Compose file, [docker/coolify.compose.yml](../../docker/coolify.compose.yml), with one image per app built from [docker/Dockerfile](../../docker/Dockerfile). Every app can still be built alone.
- PostgreSQL and Redis are in the same file, on a private network that no other project on the server can reach. No port is published; only Coolify's proxy is public.
- Migrations run as the owner of the database. The API runs as `lms_app`, which can only read and change rows.
- Coolify makes the passwords and keys and keeps them. None is in git or in an image.
- The builds wait for each other and every service has a memory limit, so the other projects keep running.

## Consequences

- One server is a single point of failure, and deployments have a short interruption. The API keeps no state, so it can move to more servers later without code changes.
- The server's firewall cannot allow only Cloudflare while other projects on it are not behind Cloudflare. The LMS needs its own rule in the proxy for that (see "Before real students" in [docs/deployment.md](../deployment.md)).
- Uploads with a malware scan (ClamAV) need more memory than this server has free.
- Backups of the database are still our own job (REQ-GLB-SEC-009) and are not part of this file yet.
