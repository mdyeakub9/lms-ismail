#!/usr/bin/env bash
# Enforces the PR rules from docs/requirements/README.md.
# Inputs come from environment variables (never interpolated into code):
#   PR_TITLE, PR_BODY, BASE_SHA, HEAD_SHA
set -euo pipefail

fail=0
err() { echo "::error::$1"; fail=1; }

changed="$(git diff --name-only "$BASE_SHA" "$HEAD_SHA")"
echo "Changed files:"
echo "$changed"

# 1. Title must have a known prefix.
if ! [[ "$PR_TITLE" =~ ^(req|feat|fix|chore|docs|ci|refactor|test|build|deps)(\(.+\))?:\  ]]; then
  err "PR title must start with one of: req:, feat:, fix:, chore:, docs:, ci:, refactor:, test:, build:, deps: (got: '$PR_TITLE')"
fi

touches_requirements=0
if grep -q '^docs/requirements/' <<<"$changed"; then touches_requirements=1; fi

# 2. Requirements change only in req: PRs, and req: PRs change nothing else
#    except docs/features/, docs/decisions/ and docs/CHANGELOG.md.
if [[ $touches_requirements -eq 1 && ! "$PR_TITLE" =~ ^req ]]; then
  # Allowed once: the foundation PR that creates docs/requirements/ for the first time.
  if git cat-file -e "$BASE_SHA:docs/requirements" 2>/dev/null; then
    err "docs/requirements/ may only change in a PR whose title starts with 'req:'."
  fi
fi
if [[ "$PR_TITLE" =~ ^req ]]; then
  other="$(grep -vE '^docs/(requirements|features|decisions)/|^docs/CHANGELOG\.md$' <<<"$changed" || true)"
  if [[ -n "$other" ]]; then
    err "A req: PR may only change docs/requirements, docs/features, docs/decisions and docs/CHANGELOG.md. Also changed: $(tr '\n' ' ' <<<"$other")"
  fi
fi

# 3. feat: and fix: PRs must name the REQ IDs they implement.
if [[ "$PR_TITLE" =~ ^(feat|fix) ]]; then
  if ! grep -qE 'REQ-[A-Z]{3}(-[A-Z]{3})?-[0-9]{3}' <<<"$PR_BODY"; then
    err "feat:/fix: PRs must list at least one REQ ID (e.g. REQ-ADM-012) in the description."
  fi
fi

# 4. A REQ ID named in the PR must exist in docs/requirements/.
ids="$(grep -oE 'REQ-[A-Z]{3}(-[A-Z]{3})?-[0-9]{3}' <<<"$PR_BODY" | sort -u || true)"
for id in $ids; do
  if ! grep -rqF "$id" docs/requirements/; then
    err "$id is named in the PR but does not exist in docs/requirements/."
  fi
done

exit $fail
