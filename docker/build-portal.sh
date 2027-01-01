#!/bin/sh
# Builds one portal inside docker/Dockerfile: the files to /out/srv, and the
# security headers of its security-headers.ts as nginx configuration.
set -eu
app="$1"
pnpm install --frozen-lockfile --offline --filter "@lms/$app..."
pnpm --filter @lms/shared build
pnpm --filter "@lms/$app" build
mkdir -p /out/srv /out/etc/nginx/snippets
cp -r "apps/$app/dist/." /out/srv/
node docker/portal-headers.mjs "$app" > /out/etc/nginx/snippets/security-headers.conf
