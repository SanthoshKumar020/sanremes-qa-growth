# Improve loop — how a backlog item becomes a change

The tester is not testing-only. This loop is how it **adds features and
improves existing ones**, one backlog item at a time. It is the bug loop's
sibling: same safety rules, different starting point (an improvement, not a
failure).

## The loop

### 0. Guard — check for duplication BEFORE starting

Work already in flight:

- **gstack pack** — being built now (native SanRemes pack: office-hours
  idea validation, plan-review panel, review + second-model reviewer,
  destructive-command guard, evals). Anything about review, planning, or
  command guards belongs to it until it lands.
- **Hermes mapping** — queued next (266 plugins → already-have /
  adapt-as-native / skip-with-reason). Anything that looks like a Hermes
  plugin area (task boards, inbox, delegation, session receipts) must wait
  for the mapping's verdict.

If the item overlaps either, **skip it**: mark it `skipped` in
[`improvements.md`](improvements.md) with the reason, and do not start it.
If it is unclear, ask the user — do not guess.

### 1. Pick a backlog item

Smallest clean item first. Read its entry in `improvements.md` (problem,
proposed change, acceptance criteria, verification plan). If the entry is
wrong or stale, fix the entry first and say so in the report.

### 2. Reproduce / understand

- For a behaviour item: reproduce it in an isolated fixture first, so the
  change has a before/after.
- For a gap item (something missing): confirm the gap is real in the
  pinned SanRemes commit — read the code, do not trust the backlog's word.
- Record: SanRemes commit, what was checked, what the current behaviour is.

### 3. Design the smallest change

- Smallest change that meets the acceptance criteria. No drive-by refactors,
  no scope creep into neighbouring items.
- If the design needs a product call (a new default, a visible behaviour
  change, anything the user would notice and might not want), stop and ask
  the user before implementing.

### 4. Implement on a SanRemes branch

- Branch in a SanRemes checkout: `improve/<short-name>` off the pinned
  commit (see `TARGET.md`).
- Follow the house rules exactly — see `qa/HOUSE-RULES.md` (isolated
  fixtures only, file-size ratchet, one-at-a-time typecheck with
  `NODE_OPTIONS=--max-old-space-size=4096`, `oxlint --deny-warnings`,
  focused tests only, temp commits, never `git stash`).
- Commit author: `Santhoshkumar Karthikeyan
  <kumarsanthosh2743@gmail.com>`; pushes need
  `GIT_CONFIG_GLOBAL=/home/hatch/.gitconfig`.

### 5. Verify (the same way SanRemes verifies itself)

- The change must meet its acceptance criteria **and** keep the focused
  test suite for the touched area green.
- Verification is by **isolated fixtures only** — never against the user's
  live app, live data, or his accounts.
- Write the verification report (template in `qa/runs/TEMPLATE.md`):
  what changed (files + lines), what was run, what passed, what is still
  untested, and what the user must check on his laptop if the change
  touches Windows-only behaviour.

### 6. Hand over (do not merge, do not push to SanRemes master)

- Leave the branch in the checkout + the report in `qa/reports/`.
- Update the backlog entry's status (`in-progress` → handed over).
- Tell the user: the improvement, the branch, the evidence, and the
  one-line decision needed ("merge branch X" / "needs a different fix" /
  "leave it").
- Never push anything to SanRemes master/main. Never run a release.

## What the loop does NOT do

- It does not decide the two open review items (Cloud/Team real-vs-hide,
  T7 team-setup auto-apply). Those need the user's call first and are not
  in the backlog.
- It does not reword acceptance criteria to hide a miss. A missed criterion
  is a missed criterion — fix the change, don't rewrite the goal.
- It does not skip verification because the change "looks obvious".

## Tracking

The desktop app's Improvements section shows the same backlog and tracks
each run: item → branch → verification result. A run is also recorded as a
file under `improve/runs/<item>-<date>.md` when the loop runs outside the
app, so the app and the docs never disagree about what happened.
