#!/usr/bin/env bash
# Synthetic render test — proves the edit pipeline on this VM with a
# generated input (no OBS, no display, no real recording needed).
# Generates a 6s 1920x1080 test clip, runs render.mjs on it, and asserts the
# output is a finished vertical clip with captions burned and a manifest.
# Nothing here posts anything anywhere.
set -u
cd "$(dirname "$0")/.." || exit 1
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
FAIL=0
check() { # check <label> <command...>
  local label="$1"; shift
  if "$@"; then echo "PASS: $label"; else echo "FAIL: $label"; FAIL=1; fi
}

ffmpeg -v error -f lavfi -i testsrc=size=1920x1080:rate=30:duration=6 \
  -f lavfi -i sine=frequency=440:duration=6 \
  -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest -y "$TMP/raw.mp4" \
  || { echo "FAIL: could not generate the synthetic input"; exit 1; }

LOG="$TMP/render.log"
node render/render.mjs --scenario resume-bot --input "$TMP/raw.mp4" \
  --out "$TMP/out" --no-tts > "$LOG" 2>&1 || { echo "FAIL: render.mjs exited non-zero"; cat "$LOG"; exit 1; }
OUT="$TMP/out/resume-bot-$(date +%F).mp4"

check "output clip exists" test -f "$OUT"
check "output is 1080x1920" sh -c "[ \"\$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 \"$OUT\")\" = '1080,1920' ]"
check "output duration ~6s" node -e "const {execFileSync}=require('child_process');const d=parseFloat(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',process.argv[1]],{encoding:'utf8'}));process.exit(d>=5.5&&d<=6.5?0:1)" "$OUT"
check "ASS caption file generated with the hook" sh -c "grep -q 'This resume took 60 seconds' \"$TMP/out/resume-bot-$(date +%F).ass\""
check "ffmpeg ran the captions filter" grep -q "ass=" "$LOG"
check "manifest exists, approved false" sh -c "grep -q '\"approved\": false' \"$TMP/out/resume-bot-$(date +%F).manifest.json\" && grep -q '\"scenario\": \"resume-bot\"' \"$TMP/out/resume-bot-$(date +%F).manifest.json\""
check "manifest records 1080x1920" sh -c "grep -q '\"width\": 1080' \"$TMP/out/resume-bot-$(date +%F).manifest.json\" && grep -q '\"height\": 1920' \"$TMP/out/resume-bot-$(date +%F).manifest.json\""
check "manifest records captions source scenario" sh -c "grep -q '\"source\": \"scenario\"' \"$TMP/out/resume-bot-$(date +%F).manifest.json\""

# --fit pad (blurred-background) must also land 1080x1920.
node render/render.mjs --scenario resume-bot --input "$TMP/raw.mp4" \
  --out "$TMP/out-pad" --fit pad --no-tts > "$TMP/render-pad.log" 2>&1 \
  || { echo "FAIL: render.mjs --fit pad exited non-zero"; cat "$TMP/render-pad.log"; FAIL=1; }
check "pad fit is 1080x1920" sh -c "[ \"\$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 \"$TMP/out-pad/resume-bot-$(date +%F).mp4\")\" = '1080,1920' ]"

# --captions auto without faster-whisper must fall back to scenario lines.
node render/render.mjs --scenario resume-bot --input "$TMP/raw.mp4" \
  --out "$TMP/out-auto" --captions auto --no-tts > "$TMP/render-auto.log" 2>&1 \
  || { echo "FAIL: render.mjs --captions auto exited non-zero"; cat "$TMP/render-auto.log"; FAIL=1; }
check "auto captions fall back to scenario lines" grep -q "falling back to the scenario caption lines" "$TMP/render-auto.log"

# A carousel scenario must refuse to render as a video.
if node render/render.mjs --scenario placement-bots-carousel --input "$TMP/raw.mp4" --out "$TMP/out-car" --no-tts > "$TMP/render-car.log" 2>&1; then
  echo "FAIL: carousel scenario rendered as a video (must refuse)"; FAIL=1
else
  grep -q "not a video" "$TMP/render-car.log" && echo "PASS: carousel scenario refuses to render" || { echo "FAIL: carousel refusal message wrong"; FAIL=1; }
fi

exit $FAIL
