#!/usr/bin/env bash
# qa/run-prompt-test.sh — the prompt-send Playwright test (e2e/prompt.spec.ts):
# create a bot, type into the chat prompt, send it, and assert the user
# message AND a bot reply appear. The reply comes from the repo's own fake
# ACP CLI (server/testing/fake-acp-cli.ts) registered as a test-only instance
# in the fixture config — no production code, no real model, no network.
#
# Usage: ./qa/run-prompt-test.sh [--help]
# Exit 0 = the prompt test passed. Exit 1 = it failed (open qa/BUG-LOOP.md).
# Exit 3 = the spec is not in this checkout — the prompt test lives on the
# SanRemes branch qa/prompt-send-test; point PROMPT_TEST_DIR at a checkout
# of that branch and re-run. This is a "not available here" answer, not a fail.
set -u
cd "$(dirname "$0")" || exit 1
. ./config.sh

if [ "${1:-}" = "--help" ]; then
  echo "Usage: $0 [--help]"
  echo "Runs: pnpm exec playwright test --project=dev e2e/prompt.spec.ts"
  echo "Against: \$PROMPT_TEST_DIR if set, else \$SANREMES_DIR"
  echo "  (default $HOME/workspace/sanremes-v0137)."
  echo "The spec lives on SanRemes branch qa/prompt-send-test. If this"
  echo "checkout does not have e2e/prompt.spec.ts the script exits 3 and"
  echo "says so — it never pretends the prompt was tested."
  echo "Needs: node_modules installed in the SanRemes checkout; xvfb-run on headless Linux."
  exit 0
fi

DIR="${PROMPT_TEST_DIR:-$SANREMES_DIR}"
[ -d "$DIR" ] || { echo "FAIL: checkout not found: $DIR"; exit 2; }
HEAD="$(git -C "$DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)"
echo "SanRemes checkout: $DIR @ $HEAD"
if [ ! -f "$DIR/e2e/prompt.spec.ts" ]; then
  echo "NOT AVAILABLE: e2e/prompt.spec.ts is not in this checkout."
  echo "The prompt-send test lives on SanRemes branch qa/prompt-send-test."
  echo "Set PROMPT_TEST_DIR to a checkout of that branch and re-run."
  exit 3
fi

cd "$DIR" || exit 2
if [ -z "${DISPLAY:-}" ] && command -v xvfb-run >/dev/null 2>&1; then
  echo "No DISPLAY — running under xvfb-run."
  xvfb-run -a pnpm exec playwright test --project=dev e2e/prompt.spec.ts
else
  pnpm exec playwright test --project=dev e2e/prompt.spec.ts
fi
