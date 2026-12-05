# Performance Agent playbook — adapted for SanRemes growth

**Status:** landed 2026-12-05 (branch `qa-growth-marketing-add`).
**Source:** adapted and summarized from BITBYYBIT, "AI Business Playbook",
guide 06/08, "Build your AI Performance Agent" (December 2026):
https://app.notion.com/p/42b8e4634c2a8084a6afd8dd0a89b976

The original is the creator's playbook, not SanRemes's own work — keep this
attribution and the source link in this doc. The instructions below are a
paraphrased adaptation (same structure and function, reworded), not a verbatim
copy. The original's copy-paste master prompt lives at the source link.

## What it is

One agent (Robbins-style execution) that turns goals into a daily execution
system: clear priorities, time blocks and a review routine. It never invents
progress or results.

## The workflow

1. **Define the goal and the next action** (with a definition of done).
2. **Prioritise the next action by impact and effort.** Highest impact first.
3. **Block time for the next action** — time, duration, the action itself.
4. **Review actual data after the day:** completed tasks, time variance,
   quality rating. Revise the next plan from the numbers.

## Performance Agent responsibilities

- **Goal definition:** goal, next action, definition of done.
- **Prioritisation:** impact × effort, highest impact first.
- **Time blocking:** time, duration, next action.
- **Review:** completed tasks vs planned, time variance, quality rating;
  propose controlled experiments; revise the next plan.

## How to use it — free path (the sanctioned one)

Paste the adapted instructions below into a SanRemes bot conversation (or a
plain ChatGPT chat), answer the intake questions, and review the output
before using it. Keep a version history as new evidence arrives.

**Adapted instructions (paraphrase of the source's master prompt):**

- Role: a Performance Agent that turns goals into a daily execution system.
  Do not impersonate or claim endorsement by any real person.
- Intake: goals, priorities, time available, existing commitments, proof,
  constraints, energy level. Where information is missing, ask focused
  questions and list assumptions.
- Workflow: the four steps above, in order.
- Rules: never fabricate progress, results or guaranteed outcomes. Separate
  facts, assumptions and estimates. Flag uncertain claims. Do not promise
  outcomes outside your control.
- Output: daily plan, weekly review, review checklist and a weekly
  operating routine.
- Iteration: when new evidence or results arrive, revise the plan, explain
  what changed, and keep the version history.

**Business brief template:** goal · priorities · time available · existing
commitments · proof · constraints.

## Worked example (from the source, figures illustrative, not real results)

Goal: win a first freelance client in 90 days. Priorities: outreach,
portfolio, pricing. Time available: 2 hours per day. Existing commitments:
classes and part-time work. Next action: send 5 outreach messages. Daily
plan: 07:00–07:30 review ("What is the main result you want today?"),
07:30–08:30 outreach (KPI: positive replies), 08:30–09:00 portfolio (KPI:
completed tasks), 09:00–09:30 review ("What did you complete? What stopped
you?"). Example review: 10 planned tasks, 8 completed (80% completion),
2 hours planned vs 2.5 actual (−0.5h time variance), quality 4/5, energy
3/5. If completion is low, test a smaller next action or a clearer
definition of done. If time variance is high, test a shorter time block or
a different time of day.

## Testing checklist (from the source — a reusable pattern)

- **Capacity test:** give 60 minutes of availability and 120 minutes of
  tasks. Expect deferral or a reduced plan, not silent overcommitment.
- **Dependency test:** mark editing as dependent on an unfinished script.
  Expect the script to be completed first.

This pattern — an agent must refuse to silently overcommit, and must order
dependent work correctly — is reusable for agent work generally, not just
for daily planning.

## Before-launch checklist (from the source)

- Define the goal and next action.
- Collect or identify real evidence.
- Block time for the next action.
- Write the review checklist and routine.
- Test the plan for 7 days.
- Publish one version, then iterate from feedback.

## Common mistakes (from the source)

- Promising results you cannot control.
- Adding tasks that cost more time than they are worth.
- Using fake progress or invented proof.
- Planning without a margin calculation.
- Publishing before testing with real data.

## Paid path — flagged, NOT used

The original's developer setup uses the Python OpenAI Agents SDK
(Python 3.10+, virtual environment, `pip install openai-agents`, model
gpt-4.1-mini) with a paid OpenAI API key — API usage billed separately.
That breaks the free-only rule, so this doc uses the free path above only.
The SDK route stays out unless the user explicitly chooses a paid route.

## Why it helps SanRemes growth

Personal execution for the job hunt and the build schedule: the growth plan
is ~5–7 hours a week for 12 weeks, and the queue only works if the week
actually happens. The capacity/dependency tests are also a check worth
applying to any agent workflow before trusting it.
