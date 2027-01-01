# LMS

Learning management system: public website, Admin portal, Instructor portal and Student portal, backed by one API.

- **Requirements (source of truth):** [`docs/requirements/`](docs/requirements/README.md)
- **Feature discussions:** [`docs/features/`](docs/features/README.md)
- **Decisions (why we chose X):** [`docs/decisions/`](docs/decisions/README.md)
- **Rules for AI and contributors:** [`CLAUDE.md`](CLAUDE.md)

## Structure

```
apps/
  landing/      Next.js public site        -> www.<domain>
  admin/        React + Vite admin portal  -> admin.<domain>
  instructor/   React + Vite instructor    -> teach.<domain>
  student/      React + Vite student       -> app.<domain>
  api/          Node.js + Express API      -> api.<domain>
packages/
  shared/       types + Zod schemas only
  ui/           common UI components only
  config/       shared tsconfig
docs/           requirements, features, decisions
docker/         local services (Postgres, Redis, mail inbox, file storage, malware scanner), production images and Compose file (docs/deployment.md)
```

Each app builds and deploys on its own. CI blocks any import from one app into another.

## Run locally

Needs Node.js 22, pnpm 10 and Docker.

```bash
cp .env.example .env
docker compose -f docker/docker-compose.yml up -d   # Postgres, Redis, Mailpit, file storage, malware scanner on 127.0.0.1 only
pnpm install                                        # also generates the Prisma client
pnpm --filter @lms/api db:migrate                   # create/update database tables
pnpm dev                                            # all apps
pnpm --filter @lms/api dev                          # just one app
pnpm check                                          # lint + boundaries + typecheck + test (needs Docker services up)
pnpm --filter @lms/api create-super-admin           # first Super Admin (asks for name, email, password)
```

Fill `JWT_KEYS` and `DATA_ENCRYPTION_KEYS` in `.env` first (see the comments in `.env.example`). Emails sent locally appear at http://127.0.0.1:8025.

The local file storage needs about half a minute after every start, and the malware scanner a few minutes after its first one. Until both are ready, an upload answers "try again later".

| App | URL |
|---|---|
| landing | http://localhost:3000 |
| admin | http://localhost:5173 |
| instructor | http://localhost:5174 |
| student | http://localhost:5175 |
| api | http://localhost:4000/health |
| mail inbox (local) | http://127.0.0.1:8025 |

## One-time GitHub setup (owner)

CI only blocks merges once `main` is protected. In **Settings → Rules → Rulesets → New branch ruleset**, target `main`, and turn on:

1. **Require a pull request before merging** (no direct pushes to `main`).
2. **Require status checks to pass**: `PR rules (title, REQ IDs, requirement lock)`, `Lint, boundaries, typecheck, test, build`, `Security scan`, `Dependency review`, `CodeQL (JavaScript/TypeScript, security-extended)`.
3. **Block force pushes** and **restrict deletions**.

While you are the only member, leave "required approvals" at 0: Claude opens PRs under your GitHub account, and GitHub never lets an author approve their own PR, so a required approval would block every merge. Your merge click is the approval, and `.github/CODEOWNERS` already names you for every path. When a second developer joins, set required approvals to 1 and turn on "Require review from Code Owners".

Also turn on **Settings → Code security**: Dependabot alerts, Dependabot security updates, secret scanning and push protection.
