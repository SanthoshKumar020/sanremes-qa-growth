# Checklist — release gate

Copy-pasteable gate: everything below must be green before a GitHub
Release. (From the 2026-12-05 growth research, §3.4.)

- [ ] 1. Unit + IPC contract tests pass (Windows runner, public repo — free).
- [ ] 2. Playwright E2E (unpackaged) passes on Windows.
- [ ] 3. Packaged smoke passes (dir build, every `require` resolves inside
      `app.asar`, packaged app launches).
- [ ] 4. Perf benches within budget (time-to-window <2s, time-to-interactive
      <3s, idle memory <250MB) — or a written exception in the release notes.
- [ ] 5. Eval suite: pass rate ≥ threshold (≥90%), zero regression on the
      "must-pass" subset.
- [ ] 6. Manual pass (30 min, same checklist every time): install the .exe
      on a clean profile, run 3 flagship templates end-to-end, check
      SmartScreen text, check the website download link points at the new
      release, check the README quickstart matches the new version.
- [ ] 7. Version bump, changelog, GitHub Release with SHA256 checksums.
      Unsigned-installer honesty: state "not code-signed yet" in the
      release notes rather than letting users discover it.
- [ ] 8. Post-release: announce in the same channels as the launch (X
      thread, Discord #announcements, dev.to changelog post) within 24h,
      and watch the first 10 installs' issues.
