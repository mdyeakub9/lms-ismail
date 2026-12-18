# 0003: Hosting on Hetzner behind Cloudflare

- **Status:** accepted
- **Date:** 2026-12-18
- **Requirement:** REQ-GLB-003, REQ-GLB-SEC-001, REQ-GLB-SEC-009

## Context

The owner chose Hetzner.

## Decision

Hetzner Cloud: Load Balancer, 2+ app servers running Docker, a separate PostgreSQL server and Redis, all on a private network; Hetzner Firewall; Object Storage for files; Storage Box for encrypted daily backups plus one off-site copy. Cloudflare in front for CDN, WAF and DDoS protection. Deploys via GitHub Actions.

## Consequences

- Low cost and good performance in Europe; Cloudflare handles global caching.
- Hetzner has no managed PostgreSQL, so we own backups, restore tests, upgrades and failover. These are tracked as requirements (REQ-GLB-SEC-009), not left to chance.
