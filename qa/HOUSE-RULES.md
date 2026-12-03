# House rules — SanRemes rules every QA fix must follow

These are the SanRemes repo's own rules (from its `AGENTS.md`). A QA fix that
breaks them is not a fix — it is a new bug. Read the repo's `AGENTS.md` in full
before touching SanRemes code; this file is the short version.

## Verification

- **Isolated fixtures only.** Never verify against the user's live app, live
  data, or his accounts. A fix is proven by a fixture, not by running it on
  his machine's real state.
- **Focused tests only.** The full `pnpm test` never finishes on this VM.
  Run the tests for the touched area only.
- **Typecheck one at a time** with `NODE_OPTIONS=--max-old-space-size=4096`.
  The full `tsc -b` OOMs on this VM (6 GB cgroup) — CI is the gate.
- **Lint:** `oxlint --deny-warnings`. Zero warnings.
- **i18n:** if a fix touches UI strings, `i18n:check` must pass (17 languages).

## File-size ratchet

- `server/index.ts` counts only DOWN.
- A new file over 1000 lines needs a LINES entry.
- HARD_CAP is 2000 lines. Never add a file over it.
- Never set `SANREMES_SKIP_HOOKS=1`.

## Git

- **Never `git stash`** — it is repo-global, not per-worktree, and it has
  cross-contaminated worktrees before. Use temp commits instead.
- Commit author: `Santhoshkumar Karthikeyan <kumarsanthosh2743@gmail.com>`.
- Pushes need `GIT_CONFIG_GLOBAL=/home/hatch/.gitconfig`.
- Push main as `git push origin master:main` plus a separate
  `git push origin master` — and only when the user ordered a push.
- One heavy job at a time on this VM.

## Design

- `DESIGN.md`: Lucide icons only, NO emoji icons in the app UI.
- Strict comment rules (see repo `AGENTS.md`).
- `store.tsx` is frozen (~3248/3260 lines) — do not grow it.
- LICENSE/NOTICE Apache attribution must stay.

## Releases (not this harness's job)

- Release only via `package-win.yml` (never `release.yml`), all three files
  (exe + `.exe.blockmap` + `latest.yml`), verified downloadable with `curl -L`.
- The QA harness never runs a release.
