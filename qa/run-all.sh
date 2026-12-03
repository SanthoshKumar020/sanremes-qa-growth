#!/usr/bin/env bash
# qa/run-all.sh — the whole dev-mode QA suite in one command.
# Runs, in order: Playwright dev suite, computer-use bench smoke (1 iteration),
# awwwards-audit skill tests. Writes a dated log to qa/runs/<YYYY-MM-DD-HHMM>.md
# and prints PASS/FAIL per check at the end.
#
# Usage: ./qa/run-all.sh [--help] [--playwright-only] [--bench-only] [--audit-only]
# Exit 0 = every selected check passed. Exit 1 = at least one check failed.
# A failed check means: open the bug loop (qa/BUG-LOOP.md), do not re-run blind.
set -u
cd "$(dirname "$0")" || exit 1
. ./config.sh

ONLY=""
for a in "$@"; do
  case "$a" in
    --help)
      echo "Usage: $0 [--help] [--playwright-only] [--bench-only] [--audit-only]"
      echo "Runs all dev-mode checks against \$SANREMES_DIR at \$TARGET_COMMIT and"
      echo "writes a log to qa/runs/<YYYY-MM-DD-HHMM>.md."
      echo "Checks: 1) pnpm test:e2e (Playwright dev, 7 tests)"
      echo "        2) pnpm bench:computer-use --iterations 1 (smoke, NOT a baseline)"
      echo "        3) vitest skills/awwwards-audit-skills.test.ts skills/awwwards-skills.test.ts"
      echo "Laptop-only checks are NOT here: packaged Playwright, bench baseline,"
      echo "command-prompt auto-open — see qa/runbooks/."
      exit 0;;
    --playwright-only) ONLY=playwright;;
    --bench-only) ONLY=bench;;
    --audit-only) ONLY=audit;;
    *) echo "Unknown flag: $a (try --help)"; exit 2;;
  esac
done

[ -d "$SANREMES_DIR" ] || { echo "FAIL: SANREMES_DIR not found: $SANREMES_DIR"; exit 2; }
HEAD="$(git -C "$SANREMES_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)"
STAMP="$(date +%Y-%m-%d-%H%M)"
LOG="$QA_RUNS_DIR/$STAMP.md"
mkdir -p "$QA_RUNS_DIR"

{
  echo "# QA run $STAMP"
  echo
  echo "- SanRemes checkout: \`$SANREMES_DIR\`"
  echo "- HEAD: \`$HEAD\` (pinned \`$TARGET_COMMIT\`)"
  [ "$HEAD" = "$TARGET_COMMIT" ] || echo "- WARNING: HEAD != pin — results are for $HEAD, not the pinned commit."
  echo "- Runner: \`qa/run-all.sh $*\`"
  echo
} > "$LOG"

run_check() { # $1 = label, $2 = script, $3... = args
  local label="$1"; shift
  echo "=== $label ==="
  echo "## $label" >> "$LOG"
  echo >> "$LOG"
  if "$@" >> "$LOG" 2>&1; then
    echo "$label: PASS"
    echo "- Result: **PASS**" >> "$LOG"
  else
    echo "$label: FAIL (see $LOG)"
    echo "- Result: **FAIL** — see the output below in this log." >> "$LOG"
    return 1
  fi
  echo >> "$LOG"
  return 0
}

FAIL=0
[ "$ONLY" = "bench" ] || [ "$ONLY" = "audit" ] || run_check "Playwright dev (7 tests)" ./run-playwright-dev.sh || FAIL=1
[ "$ONLY" = "playwright" ] || [ "$ONLY" = "audit" ] || run_check "Bench smoke (1 iteration)" ./run-bench.sh --iterations 1 || FAIL=1
[ "$ONLY" = "playwright" ] || [ "$ONLY" = "bench" ] || run_check "awwwards-audit skill tests" ./run-awwwards-audit.sh || FAIL=1

{
  echo "## Verdict"
  echo
  if [ "$FAIL" = 0 ]; then echo "**ALL PASS**"; else echo "**FAILURES — open qa/BUG-LOOP.md**"; fi
} >> "$LOG"

echo
echo "Log: $LOG"
[ "$FAIL" = 0 ] && echo "Verdict: ALL PASS" || echo "Verdict: FAILURES — open qa/BUG-LOOP.md"
exit "$FAIL"
