#!/usr/bin/env bash
# marketing/record.sh — screen-record a SanRemes feature on the Windows laptop.
# Usage: ./marketing/record.sh <feature> [seconds] [--help]
#   feature: short slug, e.g. job-bot, company-workspace, approvals
#   seconds: clip length, default 60, max 90 (reels want <=60).
# Output: recordings/<feature>-<YYYY-MM-DD-HHMM>.mp4 (gitignored, never committed).
#
# LAPTOP-ONLY: this script REFUSES to run on Linux/macOS. Screen recording a
# Windows desktop needs Windows (ffmpeg gdigrab). There is no real desktop
# on the Linux VM.
set -u
cd "$(dirname "$0")/.." || exit 1

if [ "${1:-}" = "--help" ]; then
  echo "Usage: $0 <feature> [seconds] [--help]"
  echo "Records the SanRemes desktop on Windows with ffmpeg gdigrab."
  echo "Example: $0 job-bot 60"
  echo "Requires: Windows + ffmpeg on PATH + SanRemes running."
  exit 0
fi

FEATURE="${1:-}"
SECONDS="${2:-60}"
[ -n "$FEATURE" ] || { echo "Usage: $0 <feature> [seconds]"; exit 2; }
case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*) ;;
  *) echo "FAIL: record.sh is laptop-only (Windows). This machine is $(uname -s) — there is no Windows desktop to record here."; exit 3;;
esac
command -v ffmpeg >/dev/null 2>&1 || { echo "FAIL: ffmpeg not found on PATH. Install it (winget install ffmpeg) and retry."; exit 2; }
[ "$SECONDS" -gt 90 ] && { echo "FAIL: max 90 seconds per clip (reels want <=60)."; exit 2; }

mkdir -p recordings
STAMP="$(date +%Y-%m-%d-%H%M)"
OUT="recordings/${FEATURE}-${STAMP}.mp4"
echo "Recording ${SECONDS}s of the desktop — show the feature doing its thing, then let it finish."
echo "Output: $OUT"
ffmpeg -f gdigrab -framerate 30 -i desktop -t "$SECONDS" -c:v libx264 -pix_fmt yuv420p -movflags +faststart "$OUT"
echo "Done: $OUT — next: ./marketing/edit.sh $OUT ${FEATURE}.reel.mp4 --vertical"
