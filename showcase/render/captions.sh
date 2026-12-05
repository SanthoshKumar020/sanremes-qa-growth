#!/usr/bin/env bash
# Captions via faster-whisper (offline, CPU) — writes a .srt next to the input.
#
#   captions.sh <input.mp4> [--model small.en] [--out <file.srt>]
#
# Model rule (the laptop is a Ryzen 3 with 7.2 GB RAM): small.en (484 MB,
# ~1.2 GB RAM) or medium.en (1.5 GB, ~2.3 GB RAM) only. large-v3 (3.1 GB
# model, ~4.2 GB RAM) is REFUSED here — it does not fit alongside OBS +
# Electron. If faster-whisper is not installed, this script says so and
# the render step falls back to the scenario's own caption lines.
# Install: pip install faster-whisper   (models download on first use)
set -u

INPUT="${1:-}"
MODEL="small.en"
OUT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --model) MODEL="${2:-}"; shift 2 ;;
    --out) OUT="${2:-}"; shift 2 ;;
    *) shift ;;
  esac
done

[ -n "$INPUT" ] || { echo "usage: captions.sh <input.mp4> [--model small.en] [--out <file.srt>]" >&2; exit 1; }
[ -f "$INPUT" ] || { echo "ERROR: no such file: $INPUT" >&2; exit 1; }

case "$MODEL" in
  tiny|tiny.en|base|base.en|small|small.en|medium|medium.en) ;;
  *)
    echo "ERROR: model '$MODEL' is not allowed here. Use small.en (default) or medium.en. large-v3 is refused: its 3.1 GB model needs ~4.2 GB RAM and does not fit this 7.2 GB laptop alongside OBS + Electron." >&2
    exit 2
    ;;
esac

if ! command -v faster-whisper >/dev/null 2>&1; then
  echo "ERROR: faster-whisper is not installed — pip install faster-whisper (then run this again). The render step will fall back to the scenario's caption lines instead." >&2
  exit 2
fi

DIR=$(dirname "$INPUT")
BASE=$(basename "$INPUT" | sed 's/\.[^.]*$//')
OUT="${OUT:-$DIR/$BASE.srt}"

faster-whisper "$INPUT" --model "$MODEL" --language en \
  --output_format srt --output_dir "$(dirname "$OUT")"
# faster-whisper names the output after the input; move it if --out differs.
GENERATED="$(dirname "$OUT")/$BASE.srt"
if [ "$GENERATED" != "$OUT" ] && [ -f "$GENERATED" ]; then
  mv "$GENERATED" "$OUT"
fi
[ -f "$OUT" ] || { echo "ERROR: faster-whisper did not produce $OUT" >&2; exit 1; }
echo "Captions: $OUT"
