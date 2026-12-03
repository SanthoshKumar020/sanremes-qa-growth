#!/usr/bin/env bash
# qa/run-bench.sh — computer-use speed bench, smoke mode (1 iteration).
# Usage: ./qa/run-bench.sh [--help] [--iterations N] [--out FILE] [--md FILE]
# A smoke run is NOT a baseline. A real baseline needs the user's laptop:
# see qa/runbooks/03-bench-baseline.md. Exit 0 = bench completed.
set -u
cd "$(dirname "$0")" || exit 1
. ./config.sh

ITERATIONS=1
OUT=""
MD=""
while [ $# -gt 0 ]; do
  case "$1" in
    --help) echo "Usage: $0 [--help] [--iterations N] [--out FILE] [--md FILE]";
            echo "Runs: pnpm bench:computer-use --iterations N (default 1 = smoke)";
            echo "Against: \$SANREMES_DIR at \$TARGET_COMMIT"; exit 0;;
    --iterations) ITERATIONS="$2"; shift 2;;
    --out) OUT="$2"; shift 2;;
    --md) MD="$2"; shift 2;;
    *) echo "Unknown flag: $1 (try --help)"; exit 2;;
  esac
done

[ -d "$SANREMES_DIR" ] || { echo "FAIL: SANREMES_DIR not found: $SANREMES_DIR"; exit 2; }
HEAD="$(git -C "$SANREMES_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)"
echo "SanRemes checkout: $SANREMES_DIR @ $HEAD (pinned $TARGET_COMMIT)"
[ "$HEAD" = "$TARGET_COMMIT" ] || echo "WARNING: checkout HEAD ($HEAD) != pinned commit ($TARGET_COMMIT) — result is for $HEAD, not the pin."

ARGS=(--iterations "$ITERATIONS")
[ -n "$OUT" ] && ARGS+=(--out "$OUT")
[ -n "$MD" ] && ARGS+=(--md "$MD")
cd "$SANREMES_DIR" || exit 2
pnpm bench:computer-use "${ARGS[@]}"
