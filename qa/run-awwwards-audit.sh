#!/usr/bin/env bash
# qa/run-awwwards-audit.sh — verify the awwwards-audit skill still works.
# The skill itself scores a site build (see skills/awwwards-audit in SanRemes);
# this check runs the skill's own test files, so a broken skill is caught here
# instead of during a real audit. Usage: ./qa/run-awwwards-audit.sh [--help]
# Exit 0 = skill tests pass.
set -u
cd "$(dirname "$0")" || exit 1
. ./config.sh

if [ "${1:-}" = "--help" ]; then
  echo "Usage: $0 [--help]"
  echo "Runs: vitest on skills/awwwards-audit-skills.test.ts + skills/awwwards-skills.test.ts"
  echo "Against: \$SANREMES_DIR at \$TARGET_COMMIT"
  echo "This checks the audit skill, it does not audit a site. To audit a site, use the"
  echo "awwwards-audit skill inside SanRemes (bot builds from the starter, then scores it)."
  exit 0
fi

[ -d "$SANREMES_DIR" ] || { echo "FAIL: SANREMES_DIR not found: $SANREMES_DIR"; exit 2; }
HEAD="$(git -C "$SANREMES_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)"
echo "SanRemes checkout: $SANREMES_DIR @ $HEAD (pinned $TARGET_COMMIT)"
[ "$HEAD" = "$TARGET_COMMIT" ] || echo "WARNING: checkout HEAD ($HEAD) != pinned commit ($TARGET_COMMIT) — result is for $HEAD, not the pin."

cd "$SANREMES_DIR" || exit 2
pnpm vitest run skills/awwwards-audit-skills.test.ts skills/awwwards-skills.test.ts
