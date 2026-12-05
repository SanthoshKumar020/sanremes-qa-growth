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

### 7. Offer Architect playbook + SanRemes offer run (`open`)

- **Problem.** SanRemes's pricing/offer was set by discussion, never tested
  through a structured offer workflow; no offer-building bot template
  exists.
- **Proposed change.** Land the adapted playbook doc
  (`marketing/offer-architect-playbook.md`, landed 2026-12-05); run the
  six-stage workflow on SanRemes's own offer; propose an Offer Architect
  bot template for the SanRemes repo.
- **Acceptance criteria.** Doc landed with source attribution; a worked
  SanRemes offer (pitch + pricing table with assumptions + guarantee +
  test plan) recorded; template proposal written.
- **Verification plan.** Doc review; the worked offer's price-floor math
  re-checked by hand; no paid service used anywhere in the run.

### 8. Content & Marketing team playbook (`open`)

- **Problem.** The marketing half of this repo (queue + content calendar)
  has no agent workflow behind it: briefs, ideas, scripts and the weekly
  plan are made ad hoc each time.
- **Proposed change.** Land the adapted playbook doc
  (`marketing/content-marketing-team-playbook.md`, landed 2026-12-05); run
  it once on SanRemes itself — brief, 10 ideas, hooks/scripts/captions,
  weekly calendar — and feed the output into `growth/queue.yaml`.
- **Acceptance criteria.** Doc landed with source attribution; one full
  SanRemes brief + 10 ideas + calendar recorded; at least 3 of the ideas
  entered in the queue with dates.
- **Verification plan.** Doc review; the 10 ideas checked against the
  brief (specific, useful, connected to the offer); no paid service used.

### 9. Sales Machine playbook (`open`)

- **Problem.** SanRemes's funnel (website → free app → waitlist → launch)
  has never been written down as a funnel with economics; there is no
  landing-page copy, email sequence or test plan for it.
- **Proposed change.** Land the adapted playbook doc
  (`marketing/sales-machine-playbook.md`, landed 2026-12-05); run it on
  the 4 Jan waitlist → 18 Jan launch funnel: funnel map, landing-page
  copy, email sequence, economics table, 14-day test plan.
- **Acceptance criteria.** Doc landed with source attribution; funnel map
  + copy + economics table recorded; test plan has one change at a time
  with a decision rule.
- **Verification plan.** Doc review; economics formulas re-checked by
  hand; no invented traffic/conversion/revenue numbers; no paid service
  used.

### 10. Sales & Sales Psychology playbook (`open`)

- **Problem.** The freelance cold-email lane and founder outreach have no
  shared objection-handling reference: every reply is improvised, and
  price/time/trust objections get answered differently each time.
- **Proposed change.** Land the adapted playbook doc
  (`marketing/sales-psychology-playbook.md`, landed 2026-12-05); write
  the call structure + objection handling for the two live lanes
  (freelance outreach, founder outreach) from real objections only.
- **Acceptance criteria.** Doc landed with source attribution; one call
  structure + objection handling per lane recorded; no invented proof.
- **Verification plan.** Doc review; each objection answer checked
  honest/specific/testable; no manipulation, pressure or invented proof.

### 11. Performance Agent playbook (`open`)

- **Problem.** The growth plan is ~5–7 hours a week for 12 weeks and the
  queue only works if the week actually happens; there is no daily-plan /
  review routine tying the queue to the calendar.
- **Proposed change.** Land the adapted playbook doc
  (`marketing/performance-agent-playbook.md`, landed 2026-12-05); run it
  for one week against the growth queue — daily plan, time blocks, review
  — and record completion / time variance / quality rating.
- **Acceptance criteria.** Doc landed with source attribution; one week's
  plan + review recorded; capacity/dependency tests applied to the plan.
- **Verification plan.** Doc review; the week's numbers checked against
  the queue (items actually done, not claimed); no paid service used.

### 12. Automated showcase-video pipeline (`done`)

- **Problem.** Showcasing SanRemes (the fastest path to jobs, freelance
  work and eventually users) was entirely manual: record, edit, caption,
  post — every clip from scratch, and posting was a logged-in browser
  action with no approval gate in the app.
- **Proposed change.** Land `showcase/`: OBS + obsws-cli record control
  (laptop-side, needs a logged-in unlocked session — cannot run headless);
  scripted ffmpeg render to 1080x1920 with burned-in captions
  (scenario lines, or faster-whisper small.en/medium.en — never large-v3)
  and optional Piper/Kokoro narration; official-API posting only
  (Instagram Graph, YouTube Data API, LinkedIn own profile; X manual —
  its API is paid); posting is a separate explicit step that refuses
  unapproved clips and unconfigured accounts. Two shipped scenarios:
  resume-bot (video, from draft 01) and placement-bots-carousel
  (LinkedIn, from draft 02). No CapCut anywhere.
- **Acceptance criteria.** Render verified on a synthetic input
  (1080x1920, captions burned, manifest approved:false); post gates
  verified (X/manual, Reddit/manual, unapproved, unconfigured, dry-run
  preview); record refuses cleanly with no OBS; Instagram @sanremes.app
  exists but stays `configured: false` in `showcase/accounts.yaml`
  (needs a Professional account + token) — nothing pretends to be live.
- **Verification plan.** `bash showcase/test/render-synth.sh` (11 checks)
  + `bash showcase/test/post-gates.sh` (10 checks) + `pnpm test`
  (desktop unit tests) on this VM; live recording + live posting are
  laptop checks for the user, with his tokens.

## How an item becomes work

See [`IMPROVE-LOOP.md`](IMPROVE-LOOP.md). In short: guard check → pick →
reproduce/understand → smallest change on a branch → verify → report.
The desktop app's Improvements section tracks the same items.
