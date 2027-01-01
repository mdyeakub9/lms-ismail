# Deploying on Coolify

How production runs: [decision 0005](decisions/0005-one-server-with-coolify.md). The files are [docker/coolify.compose.yml](../docker/coolify.compose.yml) and [docker/Dockerfile](../docker/Dockerfile).

## Addresses

Each name needs a DNS `A` record with the IP address of the server.

| Address | Service in Coolify | Port |
|---|---|---|
| `qawmiandakhil.com`, `www.qawmiandakhil.com` | `landing` | 3000 |
| `app.qawmiandakhil.com` | `student` | 8080 |
| `teach.qawmiandakhil.com` | `instructor` | 8080 |
| `admin.qawmiandakhil.com` | `admin` | 8080 |
| `api.qawmiandakhil.com` | `api` | 4000 |

`postgres`, `redis` and `migrate` get no address.

## First deployment

1. Create an application from this repository: branch `main`, build pack **Docker Compose**, base directory `/`, compose location `/docker/coolify.compose.yml`. Leave "Connect to predefined network" off, so other projects cannot reach the database.
2. Set the domains of the table above, with the port: `https://api.qawmiandakhil.com:4000`.
3. Fill in `SMTP_URL`, for example `smtp://USER:PASSWORD@smtp-relay.example.com:587`. Special characters in the user name or password have to be URL-encoded (`@` is `%40`). Coolify makes every `SERVICE_*` value itself.
4. Deploy. `migrate` runs once and stops; that is normal.
5. In the terminal of the `api` container, make the first Super Admin: `node dist/cli/create-super-admin.js`. It asks for name, email and password.

## Settings

| Name | Default | Meaning |
|---|---|---|
| `SMTP_URL` | required | Mail server |
| `MAIL_FROM` | `no-reply@qawmiandakhil.com` | Sender; the mail provider has to know this domain |
| `CLAMAV_HOST` | empty | Malware scanner ([decision 0006](decisions/0006-file-storage-and-malware-scan.md)). While it is empty, picture uploads are refused |
| `LMS_DOMAIN` | `qawmiandakhil.com` | Changing it needs a new build and new domains in Coolify |
| `TRUSTED_PROXIES` | `loopback,uniquelocal` | See Cloudflare below |
| `JWT_KEY_ID`, `JWT_OLD_KEYS`, `DATA_KEY_ID`, `DATA_OLD_KEYS` | `k1`, empty | Only to rotate keys |

Keep a copy of `SERVICE_REALBASE64_32_DATAKEY` in a password manager. Without it, every two-step login has to be set up again, also after restoring a backup.

Uploaded pictures are in the volume `pictures` ([decision 0007](decisions/0007-pictures-on-our-own-server.md)). It stays when a new version is deployed; deleting the application together with its volumes deletes them too.

## Before real students

These parts of the approved requirements are not done by the Compose file:

- [ ] **Backup** (REQ-GLB-SEC-009): a daily encrypted backup of the database and of the uploaded pictures (volume `pictures`) to a place outside this server, and one tested restore.
- [ ] **Cloudflare** (REQ-GLB-SEC-001): the domain behind Cloudflare, with encryption mode Full (strict). First let Coolify's proxy and `TRUSTED_PROXIES` trust the [address ranges of Cloudflare](https://www.cloudflare.com/ips/). Otherwise all visitors look like a few addresses and share one rate limit. Then let the LMS addresses accept only Cloudflare.
- [ ] **Server** (REQ-GLB-SEC-001): SSH with keys only, fail2ban, automatic security updates.
- [ ] **Errors** (REQ-GLB-SEC-012): error reports and alerts.
- [ ] **Load test** (REQ-GLB-007) with the number of students of REQ-GLB-008.

## Trying the images locally

```bash
grep -v exclude_from_hc docker/coolify.compose.yml > /tmp/lms.yml   # a word only Coolify knows
docker compose --project-directory . -f /tmp/lms.yml --env-file my.env build
```
