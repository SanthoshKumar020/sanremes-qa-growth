# Runbook 02 — Packaged Playwright run (LAPTOP-ONLY)

**Job:** run the Playwright suite against the **packaged** SanRemes app
(the real installed .exe), not the dev server. This has **never executed
anywhere** — the dev run passed 7/7 here, the packaged run is still open.

## Why it matters

The dev suite proves the app works from source. The packaged run proves the
app users actually install works — installer, auto-updater files, tray,
packaged server. A bug that only exists in the packaged app can only be
caught here.

## Prerequisites (his Windows laptop)

- SanRemes v0.1.37 installed from the release exe
  (`SanRemes-0.1.37-setup.exe`), OR a fresh packaged build from source.
- Node.js + pnpm, and the SanRemes repo checked out (for the test files).
- The packaged app must be **closed** before the run (the suite launches it).

## Steps

```powershell
cd <sanremes-checkout>
pnpm test:e2e:packaged
```

That runs `playwright test -c playwright.packaged.config.ts --project=packaged`
(7 tests, dev port 18799 — never his 8799).

## Record the result

Write it in `qa/runs/<date>-packaged-e2e.md`:

```markdown
- SanRemes version + commit tested
- Command run, wall-clock time
- Tests passed / failed (list failures with the exact error)
- Screenshots/video of any failure (attach the Playwright report files)
- Verdict: packaged run PASS / FAIL
```

## On failure

Open the bug loop (`qa/BUG-LOOP.md`). A packaged-only failure usually means
a packaging difference (missing file, wrong path, updater file) — say so in
the report, with the exact file the packaged app could not find.

## Why this cannot run on the VM

The VM is Linux. The packaged app is a Windows .exe; Playwright's packaged
project launches it. There is no Windows packaged app to launch here.
