# Improvement backlog

The tester is not testing-only. It also **adds features and improves
existing ones**. This file is the backlog for that third mode. Each item has
a problem, a proposed change, acceptance criteria, and a verification plan —
so an item is only "done" when the evidence says so.

**Rules**

- Work items in `improve/` order (smallest clean item first), one at a time.
- Before starting any item, run the guard in
  [`IMPROVE-LOOP.md`](IMPROVE-LOOP.md): check it does not duplicate work
  already in flight — the **gstack pack** (being built now) and the
  **Hermes mapping** (queued next). If it overlaps, mark it `skipped` here
  and say why. Do not start it anyway.
- Same safety rules as the bug loop: never merge to SanRemes master, work on
  a branch, verify with isolated fixtures + focused tests, hand over a report
  with evidence. The user decides whether it merges.
- **Out of scope:** the two open review decisions — (a) Cloud/Team as a real
  product vs hiding the Cloud UI, (b) T7 team-setup auto-apply under Full
  access. Those need the user's call first. They are not backlog items.

## Statuses

`open` — ready to pick up · `in-progress` — a branch exists · `done` —
merged by the user (or verified and handed over) · `skipped` — overlaps
in-flight work, with the reason · `blocked` — cannot proceed, with the reason.

## Items

### 1. Prompt-send test — the chat prompt is never tested (`in-progress`, blocked)

- **Problem.** The Playwright suite (7 tests) only clicks navigation and
  dialogs. Nothing types into the chat prompt, sends a message, or checks a
  bot reply — the app's core flow. Confirmed by reading
  `e2e/smoke.spec.ts` (2026-12-03).
- **Proposed change.** New test `e2e/prompt.spec.ts` on SanRemes branch
  `qa/prompt-send-test` (off master `80b6bab1`): launch the isolated
  fixture, create a bot, click the prompt box, type, send, assert the user
  message AND a bot reply appear. The reply comes from the repo's own fake
  ACP CLI (`server/testing/fake-acp-cli.ts`) registered as a test-only
  instance in the fixture config — no production code, no real model.
  Wired into the harness as `qa/run-prompt-test.sh` (already written) and
  the desktop app's "Run prompt test" button.
- **Acceptance criteria.** The test passes in the dev fixture here (xvfb);
  the full dev suite stays green with it (8 tests); the packaged run is
  documented as laptop-only.
- **Verification plan.** `xvfb-run pnpm test:e2e --project=dev
  e2e/prompt.spec.ts` in the branch checkout; `qa/run-prompt-test.sh`
  exit 0; focused tests for any touched fixture code.
- **Status note (2026-12-03).** BLOCKED: the branch worktree
  (`~/workspace/sanremes-qa-prompt-test`) failed an execution-risk check —
  its files can run code during ordinary processing, so nothing inside it
  may be run, built, tested, or pointed at until the user explicitly says
  to go ahead. The branch exists at `80b6bab1` with no new commits. The
  runner side is done and verified: `qa/run-prompt-test.sh` exits 3 with
  an honest "not available" message until a checkout of that branch is
  approved. Nothing here is faked as passing.

### 2. CMD auto-open — confirm the cause on his install (`open`)

- **Problem.** SanRemes auto-opens on Windows boot after he closes it and
  shuts down. Diagnosed from repo code (v0.1.33): clicking X hides to the
  tray (the app keeps running); "Open at Login" and "Always-on home" are
  both OFF by default but may be on in his install; the NSIS installer
  adds no autostart; Windows may also relaunch apps left running in the
  tray at shutdown. Which switch is actually on is unverified.
- **Proposed change.** First confirm on his laptop (runbook
  `qa/runbooks/01-cmd-auto-open.md`), then make the smallest fix the cause
  calls for — e.g. a first-run note that X hides to tray, or a default
  change if a switch is wrongly on. Do not guess the fix before the check.
- **Acceptance criteria.** Cause confirmed on his install; the fix (or the
  decision that no code change is needed) recorded with the evidence.
- **Verification plan.** Laptop check first; any code change verified with
  isolated fixtures + focused tests, packaged run on his laptop.

### 3. Templates share — clipboard-only, no gallery publish (`open`)

- **Problem.** The 10-feature merge (2026-12-03, `80b6bab1`) added
  clipboard share for saved job templates (`Copy` copies the
  `.sanremes-template.json` text), but there is no publish-to-gallery for
  saved jobs — a different shape, no server route.
- **Proposed change.** Add a publish path for saved jobs to the templates
  gallery (server route + UI), reusing the existing template format.
- **Acceptance criteria.** A saved job can be published from the UI and
  appears in the Templates gallery; clipboard share still works.
- **Verification plan.** Isolated fixture with a saved job → publish →
  gallery lists it; focused tests for the new route and the UI path.
- **Guard note.** Check the Hermes mapping before starting — Hermes has
  132 Task-board plugins and template-sharing patterns that may cover
  similar ground. If the mapping already claims this, skip and note why.

### 4. Results library — capped at 200 server entries (`open`)

- **Problem.** The merged results library (`GET /api/results/library`)
  caps at 200 entries over a 2,000-row scan. Past 200 results, older ones
  are invisible in the library.
- **Proposed change.** Raise the cap or paginate it (prefer pagination if
  the shelf endpoint's hard cap of 10 is the reason for the limit — check
  first, then do the smallest change that removes the blind spot).
- **Acceptance criteria.** A library with >200 results shows/searches all
  of them (or pages through all of them); export still covers the merged set.
- **Verification plan.** Isolated fixture seeded with >200 results;
  library returns them all (or all pages); focused tests for the route.
- **Guard note.** Check the Hermes mapping before starting — "inbox"
  (everything-in-flight view) and related plugins may overlap.

### 5. Student + SMB job packs — no Coordinator role (`open`)

- **Problem.** The merged job packs (`student`, `small-business`, 4 roles
  each) have no Coordinator role, unlike the existing three packs. The
  wizard takes `bots[0]` as opener either way, so they work — but they
  lack the coordinator the other packs have.
- **Proposed change.** Add a Coordinator role to both new packs, matching
  the shape of the existing packs' Coordinator.
- **Acceptance criteria.** Opening either pack starts with a Coordinator
  bot, like the existing packs; no pack loses a role.
- **Verification plan.** Focused tests on the pack definitions + wizard
  opener; `i18n:check` if any strings are added.

### 6. Updater regeneration drops the windowsHide lines (`open`)

- **Problem.** `pnpm build:updater` regenerates
  `electron/vendor/electron-updater.cjs` and silently drops the
  hand-applied `windowsHide` lines (from `99693e95`). The v0.1.37 Windows
  exe may already carry the regenerated bundle. Linux/macOS are unaffected.
- **Proposed change.** Move the windowsHide lines into the generator
  source (or a patch step that survives regeneration) so a rebuild cannot
  silently lose them.
- **Acceptance criteria.** Running `build:updater` twice leaves the
  windowsHide lines present in the generated file both times; the Windows
  update flow is unchanged.
- **Verification plan.** Regenerate, diff, confirm the lines survive;
  focused tests for the generator if one exists. The Windows behaviour
  itself is laptop-only to confirm.

## How an item becomes work

See [`IMPROVE-LOOP.md`](IMPROVE-LOOP.md). In short: guard check → pick →
reproduce/understand → smallest change on a branch → verify → report.
The desktop app's Improvements section tracks the same items.
