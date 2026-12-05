# SanRemes QA + Growth — desktop app

A lean Electron + TypeScript shell around the harness in this repo. It is a
**shell, not a second SanRemes**: it runs the existing `qa/` scripts, shows
the `marketing/` queue, and tracks the `improve/` backlog. One window, three
sections, no heavy dependencies (electron, typescript, electron-builder only).

It is built to run on the user's Windows laptop (7.2 GB RAM) **at the same
time as SanRemes itself**, so it stays small: no bundler, no framework, no
background services.

## Install

```sh
cd desktop
pnpm install        # npm works too: npm install
pnpm run build      # tsc + copy the renderer HTML into dist/
pnpm start          # or: pnpm dev (build + start)
```

Requirements: Node 20+, `pnpm` on PATH (the QA scripts run `pnpm test:e2e`
and `pnpm exec playwright`), `bash` on PATH (on Windows: Git Bash), `ffmpeg`
on PATH for recording, and the two checkouts the app shells out to:

- this repo (`sanremes-qa-growth`) — the app finds it by walking up from its
  own folder, or set `QA_GROWTH_ROOT`, or use Settings → Choose repo folder.
- the SanRemes checkout it tests (`~/workspace/sanremes-v0137` by default —
  `qa/config.sh`'s default; override with `SANREMES_DIR` or in Settings).

## What each section does

### 1 · QA runs

- **Run full QA** — runs `qa/run-all.sh` (Playwright dev suite, bench smoke,
  awwwards-audit skill tests, prompt-send test as SKIP when the spec is
  absent). Stdout/stderr stream live into the log pane; per-check PASS/FAIL
  lines and the final verdict are shown, plus the run-log path under
  `qa/runs/`. The exit code decides the verdict.
- **Windows paths:** on the laptop the app converts Windows paths to POSIX
  form (`C:\Users\...` → `/c/Users/...`) before handing them to Git Bash —
  the MSYS2 runtime strips backslashes from the argv it receives, so a raw
  Windows script path arrives mangled and bash exits 127 (v0.1.3 fix). The
  conversion covers the script path, `SANREMES_DIR`, and the git clone
  target (see `toBashPath` in `src/lib.ts`, unit-tested in
  `test/win-path.test.mjs`). The spawn `cwd` stays a Windows path on
  purpose: Node passes it to CreateProcess as a native directory. The
  queue check (`node`) and the recorder (`ffmpeg`) are native Windows
  binaries and take Windows paths as-is.
- **Run prompt test** — runs `qa/run-prompt-test.sh`. On this checkout the
  spec is not present, so the script exits 3 and the app shows its
  **“NOT AVAILABLE HERE”** message as-is — a missing capability is shown,
  never faked as a pass.
- **Record test run** (toggle) — when on, starting a run also starts ffmpeg
  screen capture and stops it when the run ends. The clip goes to
  `marketing/raw/<YYYY-MM-DD>-<test>.mp4` (e.g. `2026-12-03-qa-run.mp4`) —
  the QA→marketing link: real proof footage of the feature working.
  - Windows: ffmpeg `gdigrab` captures the desktop.
  - Linux (dev only): the app starts its own Xvfb display (:77–:81), runs
    the QA under it, and `x11grab`s that display.
  - Anywhere else, or if ffmpeg/Xvfb is missing: the run is **refused**
    with a clear message — turn recording off to run without it.
  - Recordings are gitignored (`*.mp4` in the repo `.gitignore`).
- **Cancel** stops the running script (and the recording, if any).

### 2 · Marketing queue

- Lists every entry in `marketing/queue.json` with **Approve** / **Reject**
  buttons. Approve sets `"approved": true`, reject sets it `false`; the
  change is written back to `queue.json` on disk (via a temp file + rename).
- Shows whether `node marketing/queue-check.mjs` passes for the current
  queue. **Nothing posts unless it passes** — and the app itself never
  posts anything. Posting stays a logged-in-browser action, per
  `marketing/PIPELINE.md`.
- The results log (`marketing/results-log.md`) is shown read-only.

### 3 · Improvements

- Lists the backlog from `improve/improvements.md`, **parsed at runtime**,
  so the list stays current when the file changes. Pick an item to see its
  problem, proposed change, acceptance criteria, verification plan, and
  status notes.
- The duplication guard from `improve/IMPROVE-LOOP.md` step 0 is shown
  above the list: check every item against the **gstack pack** (in flight)
  and the **Hermes mapping** (queued next) before starting it.
- Tracking a loop run: check off the loop steps, enter the branch
  (`improve/<short-name>`) and the verification result, and save. The app
  writes `improve/runs/<item>-<date>.md` (creating `improve/runs/` on first
  use) and lists past runs. The loop itself is agent work — the app
  **tracks** it; it does not implement features autonomously and must not
  be read as doing so.

### Settings

Repo folder and SanRemes checkout path, saved to the app's user-data folder.
The repo is **not bundled** with the packaged app — the laptop needs a
`sanremes-qa-growth` clone for the app to shell out to.

## Packaging

```sh
pnpm run pack      # Linux dir build (dev verification here) → desktop/release/
pnpm run dist:win  # Windows NSIS installer — LAPTOP-ONLY, see below
```

## Honest limits — what was verified here vs laptop-only

Verified on the Linux VM (2026-12-03, see the build report):

- `pnpm install` + `tsc` build succeed; the window opens under `xvfb-run`
  and renders all four sections (smoke-tested headlessly).
- “Run full QA” really executes `qa/run-all.sh` against
  `~/workspace/sanremes-v0137` and streams real output.
- “Run prompt test” invokes `qa/run-prompt-test.sh` and shows its exit-3
  “not available here” message.
- The queue view reads the real `queue.json`; approve/reject write back.
- Recording on Linux uses the Xvfb display path (verified with a real run);
  on the VM the clip captures the QA run's own Xvfb display, not this app's
  window.

Laptop-only (never verified on this VM):

- The Windows NSIS installer. `pnpm run dist:win` was attempted on this VM
  and **failed**: `spawn wine ENOENT` — wine is not installed here, and
  electron-builder needs it for the NSIS step. The attempt did build the
  unpacked Windows app (`release/win-unpacked/`, real `SanRemes QA + Growth.exe`,
  PE32+ x86-64) and left a 190 KB `Setup.exe` shell with no payload embedded
  next to a 101 MB `.nsis.7z` — that shell is incomplete and was deleted, not
  shipped. Build the installer on the laptop:
  `cd desktop && pnpm install && pnpm run dist:win` (needs Node 20+ and
  Git Bash; the installer lands in `desktop/release/`).
- ffmpeg `gdigrab` recording of the real Windows desktop.
- The packaged Playwright run (`pnpm test:e2e:packaged`) — the desktop app
  only runs the dev-mode scripts; packaged runs stay in `qa/runbooks/`.
- Any actual posting (browser-only, by design).
- The Windows bash spawn itself: on Linux the smokes run `runQA` with POSIX
  inputs, where the path converter is a pass-through. The conversion is
  covered by the unit tests (`pnpm test` — 7 tests for `toBashPath` /
  `qaBashSpawn` in `test/win-path.test.mjs`); the real Windows proof is the
  user's laptop check after each release.

## Headless self-test (for verification, not a user feature)

```sh
QA_GROWTH_SMOKE=ui xvfb-run -a pnpm start      # window renders, sections present
QA_GROWTH_SMOKE=prompt xvfb-run -a pnpm start  # prompt test, exit-3 path
QA_GROWTH_SMOKE=qa xvfb-run -a pnpm start      # full QA run (~10–20 min on this VM)
QA_GROWTH_SMOKE=qa QA_GROWTH_SMOKE_RECORD=1 xvfb-run -a pnpm start  # full QA + recording
QA_GROWTH_SMOKE=queue QA_GROWTH_ROOT=/tmp/copy-of-repo xvfb-run -a pnpm start   # approve/reject write-back
QA_GROWTH_SMOKE=improve QA_GROWTH_ROOT=/tmp/copy-of-repo xvfb-run -a pnpm start # save a run record to improve/runs/
# setup = the fresh first-run flow (no repo found): setup panel, save-without-repo,
# pick repo folder, pick SanRemes checkout, reset, clone. Needs a scratch HOME
# (no repo in any default spot), a clean QA_GROWTH_USER_DATA, and:
QA_GROWTH_SMOKE=setup QA_GROWTH_SETUP_REPO=/tmp/copy-of-repo \
  QA_GROWTH_SETUP_SANREMES=/tmp/fake-sanremes \
  QA_GROWTH_CLONE_URL=file:///tmp/copy-of-repo \
  HOME=/tmp/scratch-home QA_GROWTH_USER_DATA=/tmp/scratch-userdata \
  xvfb-run -a node scripts/start.cjs
```

All modes need `xvfb-run` on a headless Linux VM — Electron needs a display
even for modes that never open a window. `ui` with no repo anywhere checks the
setup panel instead of the dashboard (see the `setup` mode for the full flow).

Each prints one `SMOKE_RESULT {...}` JSON line to stdout and exits. Point
`QA_GROWTH_ROOT` at a scratch copy of the repo for the queue test so the
real `queue.json` is never touched by a test.
