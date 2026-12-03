# Runbook 03 — Computer-use bench baseline (LAPTOP-ONLY)

**Job:** produce the first **real** baseline for the computer-use speed bench.
So far only smoke numbers exist (turn wall median 27.6 ms on this Linux VM —
that is NOT a baseline).

## Steps (on his Windows laptop)

```powershell
git checkout bench-computer-use-speed
pnpm install
pnpm bench:computer-use --iterations 10 --out %USERPROFILE%\sanremes-cu-bench.json --md %USERPROFILE%\sanremes-cu-bench.md
```

## Record the result

Copy the two output files' contents into `qa/runs/<date>-bench-baseline.md`,
plus:

```markdown
- Machine: Windows, Ryzen 3 7320U, 7.2 GB RAM, CPU-only
- SanRemes commit tested
- Iterations: 10
- Turn wall median / p95, per-task medians (from the .md summary)
- Verdict: baseline recorded — future runs compare against this, not the VM smoke numbers
```

## Honest gaps (known before the run)

- Env time in the bench is simulated, cost fields are null (no model runs).
- Grounding is on a synthetic tree, not the real desktop.
- The baseline is a laptop number. Do not compare it against the VM smoke
  number — different machine, different meaning.

## Re-baseline when

- A release changes computer-use code, or
- The laptop changes (new machine, more RAM), or
- The bench harness itself changes (`server/computer-use/bench.ts`).

Do not re-baseline to make a slow number look fast. A baseline is a record,
not a target.
