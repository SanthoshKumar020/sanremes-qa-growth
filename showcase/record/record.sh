#!/usr/bin/env bash
# Showcase record control — drives OBS Studio via obsws-cli (OBS WebSocket).
#
#   record.sh start <scenario-id>   — start recording (OBS must be running)
#   record.sh stop                  — stop recording, report the newest take
#   record.sh status                — JSON: is OBS reachable, is it recording
#
# This is a LAPTOP-side step. Recording needs a logged-in, unlocked Windows
# session with the screen on — it cannot run headless, locked, or on a
# server. When OBS is not reachable this script refuses with a plain reason
# instead of pretending it recorded something.
#
# Env: OBS_WS_URL (default ws://127.0.0.1:4455), OBS_WS_PASSWORD (if set in OBS).
# The OBS recording path must point at showcase/raw/ (see obs-setup.md).
set -u
cd "$(dirname "$0")/.." || exit 1

STATE_FILE="runs/record-state.json"
RAW_DIR="raw"

usage() {
  echo "usage: record.sh start <scenario-id> | record.sh stop | record.sh status" >&2
  exit 1
}

fail() { echo "ERROR: $1" >&2; exit 2; }

need_obsws() {
  if ! command -v obsws-cli >/dev/null 2>&1; then
    fail "obsws-cli is not on PATH — install it: pip install obsws-cli (then restart the terminal). OBS itself must be installed too: winget install OBSProject.OBSStudio. See showcase/record/obs-setup.md."
  fi
}

# Is OBS's WebSocket server answering? obsws-cli has no ping; a version
# query is the cheapest probe that proves the server is up.
# NOTE: the Python obsws-cli has no `general` group (that is the Dart
# obs_cli tool's syntax). Its version probe is `obs-version` (0.24.x);
# `version` is the same probe on 0.9.x. Using `general get-version`
# here made every probe fail and reported OBS "not reachable" even when
# the server was up (seen on the user's laptop 2026-12-05).
obs_reachable() {
  obsws-cli obs-version >/dev/null 2>&1 || obsws-cli version >/dev/null 2>&1
}

# Current recording state from OBS. obsws-cli prints the record status;
# fall back to the state file when OBS is down.
recording_now() {
  obsws-cli record status 2>/dev/null | grep -qi "recording.*true\|outputActive.*true"
}

status_json() {
  local reachable=false recording=false scenario="" started=""
  if obs_reachable; then reachable=true; fi
  if [ "$reachable" = true ] && recording_now; then recording=true; fi
  if [ -f "$STATE_FILE" ]; then
    scenario=$(grep -o '"scenario": *"[^"]*"' "$STATE_FILE" | sed 's/.*: *"//;s/"//')
    started=$(grep -o '"started_at": *"[^"]*"' "$STATE_FILE" | sed 's/.*: *"//;s/"//')
  fi
  printf '{"obs_reachable": %s, "recording": %s, "scenario": "%s", "started_at": "%s"}\n' \
    "$reachable" "$recording" "$scenario" "$started"
}

case "${1:-}" in
  status)
    need_obsws
    status_json
    ;;
  start)
    [ -n "${2:-}" ] || usage
    scenario="$2"
    [ -f "scenarios/$scenario.yaml" ] || fail "no scenario scenarios/$scenario.yaml"
    need_obsws
    if ! obs_reachable; then
      fail "OBS is not reachable at ${OBS_WS_URL:-ws://127.0.0.1:4455} — open OBS, check Tools -> WebSocket Server Settings is enabled and the port/password match. Recording needs a logged-in, unlocked Windows session; it cannot run headless or while the screen is locked."
    fi
    if recording_now; then
      fail "OBS is already recording — stop it first (record.sh stop)."
    fi
    mkdir -p "$RAW_DIR" runs
    if ! obsws-cli record start; then
      fail "OBS refused to start recording — is a scene selected in OBS (try the 'SanRemes demo' scene)?"
    fi
    printf '{"scenario": "%s", "started_at": "%s", "status": "recording"}\n' \
      "$scenario" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$STATE_FILE"
    echo "Recording started: $scenario (OBS WebSocket). Do the steps in scenarios/$scenario.yaml, then: record.sh stop"
    ;;
  stop)
    need_obsws
    if ! obs_reachable; then
      fail "OBS is not reachable — it may have been closed mid-recording. Check showcase/raw/ for the take."
    fi
    if ! obsws-cli record stop; then
      fail "OBS refused to stop recording."
    fi
    rm -f "$STATE_FILE"
    newest=$(ls -t "$RAW_DIR"/*.{mp4,mkv,mov} 2>/dev/null | head -1)
    if [ -n "$newest" ]; then
      echo "Recording stopped. Newest take: $newest"
      echo "Rename it to <scenario>-<date>.mp4, then render: node showcase/render/render.mjs --scenario <id> --input $newest"
    else
      echo "Recording stopped. No new file found in $RAW_DIR/ — check the OBS recording path (Settings -> Output -> Recording path should be this repo's showcase/raw/)."
    fi
    ;;
  *) usage ;;
esac
