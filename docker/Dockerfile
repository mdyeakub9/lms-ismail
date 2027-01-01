# syntax=docker/dockerfile:1
# Production images, one target per app (REQ-GLB-002): api, landing, admin, instructor, student.
#   docker build -f docker/Dockerfile --target api .
# The "lms-one-at-a-time" mount makes the builds wait for each other when all are
# started together: the small server also runs other live projects and has little free memory.
# No secret is ever a build argument: VITE_API_URL is a public address (REQ-GLB-SEC-010).

FROM node:22-alpine AS workspace
ENV CI=1 TURBO_TELEMETRY_DISABLED=1 NEXT_TELEMETRY_DISABLED=1 CHECKPOINT_DISABLE=1
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
# Fills the package store only; each app then installs just its own packages.
RUN pnpm fetch && rm -rf node_modules
COPY . .

# ---------- API ----------
FROM workspace AS api-build
RUN --mount=type=cache,id=lms-one-at-a-time,target=/lock,sharing=locked \
  pnpm install --frozen-lockfile --offline --filter "@lms/api..." \
  && pnpm --filter @lms/shared build \
  && pnpm --filter @lms/api build

# The installed packages again, without the development tools. Of the install scripts only
# the one that downloads the migration engine of Prisma runs.
FROM workspace AS api-packages
RUN --mount=type=cache,id=lms-one-at-a-time,target=/lock,sharing=locked \
  pnpm install --frozen-lockfile --offline --prod --ignore-scripts --filter "@lms/api..." \
  && cd node_modules/.pnpm/@prisma+engines@*/node_modules/@prisma/engines \
  && node scripts/postinstall.js && ls schema-engine-*

FROM node:22-alpine AS api
ENV NODE_ENV=production CHECKPOINT_DISABLE=1
WORKDIR /app
COPY --from=api-packages /repo/node_modules ./node_modules
COPY --from=api-packages /repo/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=api-packages /repo/apps/api/node_modules ./apps/api/node_modules
COPY --from=api-build /repo/packages/shared/package.json ./packages/shared/
COPY --from=api-build /repo/packages/shared/dist ./packages/shared/dist
COPY --from=api-build /repo/apps/api/package.json /repo/apps/api/prisma.config.ts ./apps/api/
COPY --from=api-build /repo/apps/api/prisma ./apps/api/prisma
COPY --from=api-build /repo/apps/api/dist ./apps/api/dist
# The folder of the uploaded pictures. A new volume takes over its owner.
RUN mkdir -p /data/files && chown node:node /data/files && chmod 700 /data/files
WORKDIR /app/apps/api
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=4s --start-period=20s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:4000/health || exit 1
CMD ["node", "dist/server.js"]

# ---------- Public website ----------
FROM workspace AS landing-build
ENV NEXT_OUTPUT=standalone
RUN --mount=type=cache,id=lms-one-at-a-time,target=/lock,sharing=locked \
  pnpm install --frozen-lockfile --offline --filter "@lms/landing..." \
  && pnpm --filter @lms/shared build \
  && pnpm --filter @lms/landing build

FROM node:22-alpine AS landing
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=landing-build /repo/apps/landing/.next/standalone ./
COPY --from=landing-build /repo/apps/landing/.next/static ./apps/landing/.next/static
USER node
EXPOSE 3000
# robots.txt needs the settings of this app, but not the API.
HEALTHCHECK --interval=15s --timeout=4s --start-period=20s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/robots.txt || exit 1
CMD ["node", "apps/landing/server.js"]

# ---------- Portals: static files behind nginx ----------
FROM workspace AS portal-build
ARG VITE_API_URL
# Address of the uploaded pictures, for the security headers; empty without uploads.
ARG VITE_FILES_URL
ENV VITE_API_URL=$VITE_API_URL VITE_FILES_URL=$VITE_FILES_URL
RUN test -n "$VITE_API_URL" || { echo "VITE_API_URL is required"; exit 1; }

FROM portal-build AS admin-build
RUN --mount=type=cache,id=lms-one-at-a-time,target=/lock,sharing=locked sh docker/build-portal.sh admin
FROM portal-build AS instructor-build
RUN --mount=type=cache,id=lms-one-at-a-time,target=/lock,sharing=locked sh docker/build-portal.sh instructor
FROM portal-build AS student-build
RUN --mount=type=cache,id=lms-one-at-a-time,target=/lock,sharing=locked sh docker/build-portal.sh student

FROM nginxinc/nginx-unprivileged:1.29-alpine AS portal
COPY docker/portal.nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=4s --start-period=5s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

FROM portal AS admin
COPY --from=admin-build /out/ /
FROM portal AS instructor
COPY --from=instructor-build /out/ /
FROM portal AS student
COPY --from=student-build /out/ /
