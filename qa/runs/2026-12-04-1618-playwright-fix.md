# QA session 2026-12-04-1618 — Playwright test + fix all issues

User order (2026-12-04 21:31 IST): "Please do a playwright test on SanRemes qa growth and fix all issues."

## Runs

| # | Check | Target | Result |
|---|---|---|---|
| 1 | Playwright dev suite (`qa/run-playwright-dev.sh`) | Pin v0.1.37 `96bfbae5` (fresh worktree `~/workspace/sanremes-qa-pin`, clean, `pnpm install` done here) | **PASS — 7/7 in 3.0m** |
| 2 | Playwright dev suite (same script) | Master HEAD `84f25987` (agent-patterns + sim-memory merges, `~/workspace/sanremes-merge-20261204`) | **PASS — 7/7 in 2.9m** |
| 3 | `qa/run-all.sh` | Pin `96bfbae5` | **ALL PASS** — Playwright 7/7, bench smoke (1 iter) PASS, awwwards-audit 12/12 PASS, prompt-send SKIP (spec absent). Log: `qa/runs/2026-12-04-1609.md` |
| 4 | Desktop headless smokes (`QA_GROWTH_SMOKE=*`) | Tester app itself, `desktop/` | **ALL PASS** — `ui` ok:true (4 sections render), `prompt` ok:true (exit-3 not-available path), `queue` ok:true (approve→true, reject→false, write-back to a COPY of the repo), `improve` ok:true (run record saved to copy), `qa` ok:true (full run via the app: Playwright PASS, bench PASS, awwwards PASS, prompt SKIP, ALL PASS) |

## Issues found

### 1. FIXED — Desktop app would not start as root (P1, tester app)
- Symptom: `pnpm start` in `desktop/` died in <1s with Electron FATAL
  `Running as root without --no-sandbox is not supported` (exit 1, SIGTRAP).
  This VM runs as root, so **no** headless smoke could run at all.
- First attempt (wrong): `app.commandLine.appendSwitch("no-sandbox")` in
  `desktop/src/main.ts` — built fine, still FATAL. The check happens in
  Electron's main delegate before any app JS runs, so the API call is too
  late. Reverted (main.ts is byte-identical to HEAD again).
- Fix (works): `desktop/scripts/start.cjs` — a launcher that spawns Electron
  with `--no-sandbox` **only when running as root** (`process.getuid() === 0`);
  normal users keep the sandbox. `package.json` `start` and `dev` now use
  `node scripts/start.cjs`. Verified: all five smokes pass after the fix.
- Files: `desktop/scripts/start.cjs` (new), `desktop/package.json`
  (one-line change: start/dev scripts + version 0.1.0 → 0.1.1).
- Release: desktop code changed → portable exe rebuilt and released as
  **v0.1.1** (same way as v0.1.0). See below.

### 2. Noted, no fix — Vite font warnings in the master run only
- `run 2` printed repeated `[WebServer] ... geist-*.woff2 is outside of Vite
  serving allow list` warnings. Cause: the merge worktree's `node_modules`
  is a symlink to the agent-patterns worktree's install, so Vite sees font
  paths outside the project root. The pin run (real `node_modules`) is clean
  and all 7 tests passed anyway. Not a product bug; no fix.

### 3. BLOCKED — prompt-send test still has no spec
- `e2e/prompt.spec.ts` does not exist in any checkout. Writing it still
  awaits the user's go-ahead (asked 2026-12-03, unanswered). `run-all.sh`
  logs it as SKIP, never a pass/fail. The 7 smoke tests still never type
  into the chat prompt or check a bot reply — that gap is real and open.

### 4. Noted, not touched — `~/workspace/sanremes-v0137` is dirty
- That worktree is on master at `80b6bab1` (NOT the pin `96bfbae5`) with 23
  uncommitted modified files (locale additions, config changes — 274
  insertions). Left untouched. Run 1 used a fresh clean pin worktree
  (`~/workspace/sanremes-qa-pin`) instead.

### 5. Not a bug — queue guard correctly FAILs unapproved posts
- The `ui` smoke's `queueCheck.pass: false` (2 posts "not approved yet") is
  the guard working as designed, not a failure. Posts stay unapproved until
  the user approves each one.

### 6. Known, still blocked — 3 self-contradictory unit tests
- `server/share.test.ts`, `server/lent-computers.test.ts`,
  `server/system-prompt.test.ts` each both require and forbid "SanRemes
  Cloud" in the same output. Fixing them needs a product copy decision from
  the user. Not encountered by these runs; still open.

## v0.1.1 release (desktop app)

- Commit: fix + version bump on `main` (sanremes-qa-growth).
- Built with `npx electron-builder --win portable` in `desktop/`.
- GitHub release `v0.1.1` with `SanRemes QA + Growth 0.1.1.exe` attached;
  download URL verified 200. README Download section updated to v0.1.1.
- Commits: `62b3ef3` (fix + bump + run logs), `8a319e2` (README link).
- Release: https://github.com/SanthoshKumar020/sanremes-qa-growth/releases/tag/v0.1.1
  (exe 93,263,920 B, HTTP 200 verified).
- Direct link (Muse storage, expires 2026-12-06 16:24 UTC):
  https://muse.ai/files/1374111102445956/1175566331700316/vxbi55mchxbpl6m91oumpeh7/SanRemes_QA___Growth_0.1.1.exe

## Still laptop-only (cannot verify on this VM)

- Packaged Playwright run, bench baseline, screen recording, command-prompt
  auto-open check, any actual marketing post (needs his approval), and
  clicking the Settings → Choose repo folder dialog on real Windows.
  (The picker's wiring was verified by code inspection: button →
  `preload.pickRepoRoot` → `qa:pick-repo-root` IPC → native folder dialog
  → layout validation → save → reload. The dialog itself was never clicked.)
