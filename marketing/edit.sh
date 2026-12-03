#!/usr/bin/env bash
# marketing/edit.sh — cut a recorded clip into a post-ready video.
# Usage: ./marketing/edit.sh <input.mp4> <output.mp4> [--vertical|--landscape] [--trim START:DURATION] [--srt captions.srt] [--help]
#   --vertical:   1080x1920 (Reels / Shorts / TikTok)
#   --landscape:  1920x1080 (LinkedIn / X / YouTube) — default
#   --trim:       keep only a slice, e.g. --trim 5:45 (start at 5s, keep 45s)
#   --srt:        burn captions from an .srt file (most people watch muted)
# For composed videos (title cards, multi-clip stories) use SanRemes's
# hyperframes skill instead of hand-cutting ffmpeg.
# Tamil subtitles: keep each line under ~18 characters — the subtitle font
# renders ~4x larger than the value you set.
set -u
cd "$(dirname "$0")/.." || exit 1

INPUT=""; OUTPUT=""; MODE="landscape"; TRIM=""; SRT=""
while [ $# -gt 0 ]; do
  case "$1" in
    --help) echo "Usage: $0 <input.mp4> <output.mp4> [--vertical|--landscape] [--trim START:DURATION] [--srt captions.srt]";
            echo "Example: $0 recordings/job-bot-2026-12-04-1000.mp4 job-bot.reel.mp4 --vertical --trim 2:55 --srt captions.srt";
            exit 0;;
    --vertical) MODE="vertical"; shift;;
    --landscape) MODE="landscape"; shift;;
    --trim) TRIM="$2"; shift 2;;
    --srt) SRT="$2"; shift 2;;
    *) if [ -z "$INPUT" ]; then INPUT="$1"; elif [ -z "$OUTPUT" ]; then OUTPUT="$1"; else echo "Unknown arg: $1"; exit 2; fi; shift;;
  esac
done
[ -n "$INPUT" ] && [ -n "$OUTPUT" ] || { echo "Usage: $0 <input.mp4> <output.mp4> [--vertical|--landscape] [--trim START:DURATION] [--srt captions.srt]"; exit 2; }
[ -f "$INPUT" ] || { echo "FAIL: input not found: $INPUT"; exit 2; }
command -v ffmpeg >/dev/null 2>&1 || { echo "FAIL: ffmpeg not found on PATH."; exit 2; }

if [ "$MODE" = "vertical" ]; then SCALE="scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2";
else SCALE="scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2"; fi

VF="$SCALE"
[ -n "$SRT" ] && VF="$VF,subtitles=$SRT:force_style='FontSize=11,MarginV=120'"
ARGS=()
[ -n "$TRIM" ] && ARGS+=(-ss "${TRIM%%:*}" -t "${TRIM##*:}")
echo "Editing $INPUT -> $OUTPUT ($MODE${TRIM:+, trim $TRIM}${SRT:+, captions $SRT})"
ffmpeg -y "${ARGS[@]}" -i "$INPUT" -vf "$VF" -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart "$OUTPUT"
echo "Done: $OUTPUT — next: add it to marketing/queue.json and run node marketing/queue-check.mjs"
