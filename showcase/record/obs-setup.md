# OBS setup — one-time, on the Windows laptop

Recording needs a **logged-in, unlocked Windows session with the screen on**.
It cannot run headless, locked, or after an RDP disconnect — the SanRemes
window must be visible and rendering. Schedule recordings while you are at
the machine. The render step (ffmpeg / captions / TTS) is the part that can
run overnight unattended.

## Install (once)

1. Install OBS Studio: `winget install OBSProject.OBSStudio`
2. Install the WebSocket CLI: `pip install obsws-cli` (Python 3.10+;
   `py -m pip install obsws-cli` if `pip` is not on PATH)
3. In OBS: **Tools → WebSocket Server Settings** → enable the server,
   note the port (default 4455) and set a password. The app and
   `record.sh` read the connection from environment variables:
   - `OBS_WS_URL` (default `ws://127.0.0.1:4455`)
   - `OBS_WS_PASSWORD` (required if you set one in OBS — keep it in the
     environment, never in a file in this repo)

## Scene (once)

- One scene, named `SanRemes demo`.
- Source 1: Window Capture of the SanRemes window (not the whole desktop —
  a window capture survives notifications popping up over the screen).
- Source 2: a text overlay with the clip's hook (e.g. "This resume took
  60 seconds.") — top third, large, readable at phone size.
- Settings → Video: 1920×1080, 30 fps. Settings → Output → Recording:
  format MP4, encoder x264 (CPU-only laptop — do not pick 4K or 60 fps,
  the Ryzen 3 will stutter).
- Settings → Output → Recording path: set it to this repo's
  `showcase/raw/` folder, so recordings land where the render step looks.

## Record a scenario

- From the tester app: Showcase section → pick a scenario → **Start
  recording** → do the steps in the scenario file → **Stop recording**.
- Or from a terminal in the repo root:
  `bash showcase/record/record.sh start resume-bot`
  `bash showcase/record/record.sh stop`
- After stop, the newest file in `showcase/raw/` is the take. Rename it
  to `<scenario>-<date>.mp4` before rendering, e.g.
  `showcase/raw/resume-bot-2026-12-07.mp4`.

## If recording refuses

- "obsws-cli is not on PATH" → `pip install obsws-cli`, restart the terminal.
- "OBS is not reachable" → open OBS, check Tools → WebSocket Server
  Settings is enabled, and the port/password match the environment.
- "No display" → you are on a locked/headless session. Unlock the machine
  and try again. This is a real limit, not a bug — see showcase/README.md.
