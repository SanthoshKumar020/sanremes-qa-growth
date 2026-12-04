# SanRemes QA + Growth

A separate harness repo for **SanRemes** — the free AI agent app for Windows
(https://github.com/SanthoshKumar020/SanRemes). It does three jobs, in three modes,
sharing one brain but with separate safety rules:

| Mode | Job | Safety rule |
|---|---|---|
| **QA** (`qa/`) | Test the SanRemes desktop app, find bugs, research fixes, propose them on branches | Never auto-merge to SanRemes master. Fixes are branches + verification reports; the user decides. |
| **Improve** (`improve/`) | Add features and improve existing ones, from a backlog, smallest clean item first | Same as QA: branches + verification reports, never auto-merge; never duplicate work already in flight (gstack pack, Hermes mapping). |
| **Growth** (`marketing/`) | Record features, edit clips, write hooks/captions, queue and post to social platforms | Nothing posts without the user's approval until he explicitly says otherwise. Max **2 posts/day per account**. |

**Everything marketing posts links to https://sanremes-website.vercel.app/ — never to the GitHub repo.**

## Download (Windows)

**[SanRemes QA + Growth 0.1.1.exe](https://github.com/SanthoshKumar020/sanremes-qa-growth/releases/download/v0.1.1/SanRemes.QA.+.Growth.0.1.1.exe)** (89 MB, portable — no install, just download and run).

Unsigned, so Windows SmartScreen will ask: click **More info → Run anyway**. Needs Git Bash and `ffmpeg` on PATH, plus the SanRemes checkout it tests (see `desktop/README.md`).

## What this repo reuses (it does not rebuild)

SanRemes v0.1.37 already ships the pieces. This repo is the **harness** that runs
them on a schedule and on the user's laptop:

- **Playwright e2e suite** — 7 tests in `e2e/smoke.spec.ts`; dev run passed 7/7 here.
  Packaged run (`pnpm test:e2e:packaged`) never executed — laptop-only.
- **Computer-use speed bench** — `pnpm bench:computer-use` (smoke numbers only so far;
  a real baseline still needs the laptop).
- **awwwards-audit skill** — scores a site build (`skills/awwwards-audit` in SanRemes).
- **Safe-apply loop + isolated-fixture verification** — the only way fixes are verified.
- **Social skills** — `instagram-agent` (includes `hookscore.py`), `last30days`,
  `humanizer`, `hyperframes`, `social-posts` (Postiz rules). The founder
  demand-testing pipeline lives outside the SanRemes repo
  (`~/workspace/sanremes-founder-run-v0137/`).

## Target

See [`TARGET.md`](TARGET.md). The harness tests SanRemes at a **recorded commit**
(currently v0.1.37, `96bfbae5`). Every run log records the commit it tested, so a
result is never confused with a different SanRemes version.

## Quick start

```sh
# QA — dev-mode checks against your SanRemes checkout (Linux VM or laptop)
./qa/run-all.sh                 # playwright dev + bench smoke + awwwards-audit tests
./qa/run-all.sh --help           # every check on its own

# Marketing — check the posting queue obeys the hard rules
node marketing/queue-check.mjs

# Marketing — record a feature clip (Windows laptop only; refuses elsewhere)
./marketing/record.sh job-bot 60

# Desktop app — one window for all three modes (laptop; Linux dev needs --no-sandbox)
cd desktop && npm install && npm run build && npx electron --no-sandbox .
```

## The three modes in one paragraph each

**QA mode.** `qa/run-all.sh` runs the Playwright dev suite, a 1-iteration bench
smoke, and the awwwards-audit skill tests against a SanRemes checkout, and writes
a dated log to `qa/runs/`. When something fails, the bug loop in
[`qa/BUG-LOOP.md`](qa/BUG-LOOP.md) applies: reproduce → research the fix on the
web → propose it on a branch in the SanRemes checkout → verify with isolated
fixtures + focused tests → write a verification report. Nothing merges itself.
Laptop-only jobs (packaged Playwright run, bench baseline, command-prompt
auto-open check) have runbooks in `qa/runbooks/`. The prompt-send test
(`qa/run-prompt-test.sh`, spec `e2e/prompt.spec.ts`) is wired into the runner
but the spec lives on the SanRemes branch `qa/prompt-send-test` — until it is
written, the runner honestly reports SKIP (exit 3), never a fake pass. The reply
in that test comes from the repo's own fake ACP CLI
(`server/testing/fake-acp-cli.ts`), registered as a test-only instance in the
fixture config: no production code, no real model, no network.

**Improve mode.** [`improve/improvements.md`](improve/improvements.md) is the
backlog — each item has a problem, a proposed change, acceptance criteria, and a
verification plan — and [`improve/IMPROVE-LOOP.md`](improve/IMPROVE-LOOP.md) is
the loop: pick the smallest clean item → smallest change that fixes it →
implement on a SanRemes branch → verify with isolated fixtures + focused tests
→ report with evidence. The desktop app's Improvements section runs the loop
from the backlog.

**Desktop app.** `desktop/` is a lean Electron shell around the three modes —
one window with QA runs, Marketing queue, Improvements, and Settings. It runs
the `qa/` scripts, records the screen while tests run (clips land in
`marketing/raw/` as proof footage), and approves/rejects queue entries (the
queue checker still has to pass before anything posts). Windows portable exe
is built on this VM (`npx electron-builder --win portable`); the NSIS installer
(`dist:win`) is still built on the laptop — it cannot be produced on a Linux VM
(no wine).

**Growth mode.** [`marketing/PIPELINE.md`](marketing/PIPELINE.md) is the pipeline:
pick a feature → screen-record it → edit the clip → write a proof-first hook and
caption → queue it → post it through the user's **logged-in browser** sessions.
Per-platform playbooks live in `marketing/platforms/`. The queue script enforces
the hard rules: max 2 posts/day per account, spaced out; approval required;
every post links to the website. Results go in `marketing/results-log.md` so the
next posts learn from the last ones. The lead feature is **Start a Company**
(the flagship: a whole company of AI specialists in one window that plans,
builds, reviews and ships) — Job Bot second. Pricing language is accurate
everywhere: free until 1,000+ weekly actives, then Rs 199/mo or Rs 999 lifetime;
Job Bot core stays free. Never "free forever".

## Hard rules (both modes)

1. **No credentials, no session data, no recordings in this repo.** `.gitignore`
   covers them. If a secret ever lands in a file, stop and tell the user.
2. **Never push to the SanRemes repo from this harness.** QA fixes live on
   branches inside a SanRemes checkout and are proposed, not pushed, until the
   user says so.
3. **Free tooling only.** No paid APIs. No mobile APK work.
4. **Be honest about where things were verified.** Packaged Windows tests, screen
   recording, and any posting cannot be verified on a Linux VM — they are
   laptop-only, with exact commands in the runbooks/playbooks.

## Honest gaps (what this repo does NOT do yet)

- The prompt-send test is not written yet. The runner and the desktop button
  exist and honestly report SKIP until the spec lands on the SanRemes branch
  `qa/prompt-send-test` (needs the user's explicit go-ahead on that worktree).
- The packaged Windows Playwright run has never executed anywhere. It is
  runbook 02 and needs the user's laptop.
- No real bench baseline exists yet (only smoke numbers from this VM).
- No post has ever gone out through this pipeline. The first batch needs the
  user's approval, and the platform playbooks are written from research, not
  from live posting experience.
- Reddit is manual by design (see `marketing/platforms/reddit.md`).
- The command-prompt auto-open cause is diagnosed from code, not confirmed on
  his install (runbook 01).
- The desktop app's Windows NSIS installer cannot be built on a Linux VM
  (no wine) — laptop-only; the portable exe CAN be built here (v0.1.0, see
  Download above). On this VM the app only runs with
  `electron --no-sandbox .` (root); that flag is not needed on his laptop.

## License

Apache-2.0, same as SanRemes.
