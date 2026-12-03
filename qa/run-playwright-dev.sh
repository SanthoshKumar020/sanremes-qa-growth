#!/usr/bin/env bash
# qa/run-playwright-dev.sh — Playwright dev suite against the pinned
# SanRemes checkout. Usage: ./qa/run-playwright-dev.sh [--help]
# Exit 0 = all tests passed. Anything else = failure; see the log.
set -u
cd "$(dirname "$0")" || exit 1
. ./config.sh

if [ "${1:-}" = "--help" ]; then
  echo "Usage: $0 [--help]"
  echo "Runs: pnpm test:e2e (Playwright --project=dev; e2e/smoke.spec.ts, plus"
  echo "  e2e/prompt.spec.ts when the checkout has it — the prompt spec lives"
  echo "  on SanRemes branch qa/prompt-send-test)"
  echo "Against: \$SANREMES_DIR (default $HOME/workspace/sanremes-v0137) at \$TARGET_COMMIT"
  echo "Needs: node_modules installed in the SanRemes checkout; xvfb-run on headless Linux."
  exit 0
fi

[ -d "$SANREMES_DIR" ] || { echo "FAIL: SANREMES_DIR not found: $SANREMES_DIR"; exit 2; }
HEAD="$(git -C "$SANREMES_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)"
echo "SanRemes checkout: $SANREMES_DIR @ $HEAD (pinned $TARGET_COMMIT)"
[ "$HEAD" = "$TARGET_COMMIT" ] || echo "WARNING: checkout HEAD ($HEAD) != pinned commit ($TARGET_COMMIT) — result is for $HEAD, not the pin."

cd "$SANREMES_DIR" || exit 2
if [ -z "${DISPLAY:-}" ] && command -v xvfb-run >/dev/null 2>&1; then
  echo "No DISPLAY — running under xvfb-run."
  xvfb-run -a pnpm test:e2e
else
  pnpm test:e2e
fi
