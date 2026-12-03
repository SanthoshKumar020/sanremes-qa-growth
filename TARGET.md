# Target: which SanRemes this harness tests

| Field | Value |
|---|---|
| SanRemes repo | https://github.com/SanthoshKumar020/SanRemes |
| Target commit | `96bfbae5` — v0.1.37 release (`fix(company): narrow workspace status members to Bot, not MeetingMember`) |
| Target branch | `master` (mirrored to `main`) |
| Recorded | 2026-12-03 |
| Checkout used for verification | `~/workspace/sanremes-v0137` (master at `96bfbae5`) |

## Why a pinned commit

A test result is meaningless without the version it ran against. Every QA run
log (`qa/runs/<date>.md`) must start with the SanRemes commit it tested. If the
checkout's HEAD does not match the pin, `qa/run-all.sh` warns and records the
actual HEAD — it does not silently test a different version.

## The 10-feature merge (landed while this repo was built)

The merge landed **2026-12-03 ~17:26 IST: merge `80b6bab1`, 140 files, +3,200/−492,
pushed to master + main** (verified by `git ls-remote`). All 10 features are in:
health check, repeat weekly (was already in v0.1.22), change-bot, Tamil core keys,
CSV before/after, templates share, results library, free-tier one-click switch,
student + SMB job packs, and the Linux/macOS installers (Linux build verified
here — AppImage/deb/rpm exist but are gitignored and unreleased, so the website
still shows Linux "coming soon"; macOS is CI-only, unverified).

This pin stays at v0.1.37 (`96bfbae5`) because that is the released version
users download. `80b6bab1` is the next pin candidate: move the pin to it (see
below) only after a release ships from it, or when QA is asked to test master
instead of the release.

## Moving the pin

1. Update the table above (commit + date + what changed).
2. Update `TARGET_COMMIT` in `qa/config.sh`.
3. Re-run `qa/run-all.sh` against the new commit and keep the run log.
4. Do not move the pin in the middle of a bug investigation — finish the
   investigation against the old pin first, then re-verify against the new one.

## Prompt-send test branch (blocked, 2026-12-03)

The prompt gap is real: the 7 smoke tests never type into the chat prompt or
check a bot reply. The fix is a new test `e2e/prompt.spec.ts` on SanRemes
branch `qa/prompt-send-test` (off `80b6bab1`), with the reply from the repo's
own fake ACP CLI (`server/testing/fake-acp-cli.ts`) registered as a
test-only instance in the fixture config — no production code, no real model.

**Blocked:** the branch worktree (`~/workspace/sanremes-qa-prompt-test`)
failed an execution-risk check — its files can run code during ordinary
processing, so nothing inside it may be run, built, tested, or pointed at
until the user explicitly says to go ahead. The branch exists at `80b6bab1`
with no new commits; nothing has been pushed from it.

The harness side is done and verified: `qa/run-prompt-test.sh` runs the spec
when the checkout has it, and exits 3 with an honest "not available" message
when it does not. `qa/run-all.sh` logs the prompt check as SKIP (never a pass
or a fail) when the spec is absent. The desktop app's "Run prompt test"
button surfaces the same message.
