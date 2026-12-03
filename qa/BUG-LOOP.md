# Bug loop — how a failure becomes a fix

One rule above all: **no fix merges itself.** Every fix is a branch in a
SanRemes checkout plus a verification report. The user decides whether it
merges. This loop is how the QA agent works a failure from detection to
proposal.

## The loop

### 1. Reproduce (isolated, never on the user's live app or data)
- Re-run the failing check alone. If it passes on re-run, record it as flaky
  with the run logs — do not "fix" a flake by changing the test.
- Write a minimal reproduction: the smallest input / click path that fails.
- Record: SanRemes commit, check name, exact failure output, machine
  (this VM vs his laptop).

### 2. Research the fix (web first, guess never)
- Search the web for the exact error. Prefer: the upstream repo's issues/docs,
  the library's changelog, and a minimal example that reproduces it.
- For UI bugs, check the awwwards-audit skill's findings before changing
  styles — a layout bug and a taste problem are different fixes.
- Keep the research note in the bug's report (links + what each source said).

### 3. Propose the fix (branch, never master)
- Branch in the SanRemes checkout: `qa/<short-bug-name>` off the pinned commit.
- Smallest change that fixes the reproduction. No drive-by refactors.
- Follow the house rules exactly — see `qa/HOUSE-RULES.md` (isolated fixtures
  only, file-size ratchet, one-at-a-time typecheck, `oxlint --deny-warnings`,
  focused tests only, temp commits, never `git stash`).

### 4. Verify (the same way SanRemes verifies itself)
- The fix must make the reproduction pass **and** keep the focused test suite
  for the touched area green.
- Verification is by **isolated fixtures only** — never against the user's live
  app, live data, or his accounts.
- Write the verification report (template in `qa/runs/TEMPLATE.md`):
  what failed, what changed (files + lines), what was run, what passed,
  what is still untested, and what the user must check on his laptop if the
  fix touches Windows-only behaviour.

### 5. Hand over (do not merge, do not push to SanRemes)
- Leave the branch in the checkout + the report in `qa/reports/`.
- Tell the user: the bug, the fix, the evidence, and the one-line decision
  needed ("merge branch X" / "needs a different fix" / "leave it").
- Never push anything to the SanRemes repo. Never run a release.

## Severity guide

| Severity | Meaning | Example |
|---|---|---|
| P0 | App unusable / data loss risk | Crash on launch, installer fails |
| P1 | A headline feature is broken | Job Bot cannot apply, Company workspace won't open |
| P2 | A feature is degraded | A bot gives wrong output, a panel renders wrong |
| P3 | Polish | Copy, spacing, a missing translation |

P0/P1 go to the user the same day. P2/P3 are batched into the next QA report.

## What the loop does NOT do

- It does not fix the user's live install. It fixes the code.
- It does not reword prompts to hide a failure. A failing test is a failing
  test — re-render the fix, don't reword the check.
- It does not skip verification because the fix "looks obvious".
