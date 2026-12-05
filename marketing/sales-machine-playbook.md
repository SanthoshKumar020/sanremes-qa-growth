# Sales Machine playbook — adapted for SanRemes growth

**Status:** landed 2026-12-05 (branch `qa-growth-marketing-add`).
**Source:** adapted and summarized from BITBYYBIT, "AI Business Playbook",
guide 04/08, "Build your AI sales machine" (December 2026):
https://app.notion.com/p/42b8e4634c2a8084a6afd8dd0a89b976

The original is the creator's playbook, not SanRemes's own work — keep this
attribution and the source link in this doc. The instructions below are a
paraphrased adaptation (same structure and function, reworded), not a verbatim
copy. The original's copy-paste master prompt lives at the source link.

## What it is

Two agents that turn an offer into a testable sales system: a three-stage
funnel, the copy for each stage, and clear economics. The pair is a **Funnel
Agent** (customer journey — Brunson-style funnel building) and a **Direct
Response Agent** (copy that states problem, agitation, solution, proof and
call to action — Schwartz-style direct response). Neither agent invents
traffic, conversion or revenue data.

## The three-stage funnel

- **Attract:** traffic source, lead magnet, landing page.
  Metrics: visitors, cost per lead.
- **Convert:** email sequence, offer, follow-up.
  Metrics: conversion rate, cost per acquisition.
- **Ascend:** upsell, cross-sell, retention offer.
  Metrics: revenue per visitor, repeat purchase rate.

## The workflow

1. **Funnel Agent designs the funnel:** offer, lead magnet, landing page,
   email sequence, upsell, follow-up. One metric per stage, one next test.
2. **Direct Response Agent writes the copy for each stage:** headline, lead,
   offer, objection handling, call to action — from real evidence only.
3. **You review the funnel and copy before publishing.** Check claims, tone
   and fit with the audience.
4. **Calculate the funnel economics** from real data: conversion rate, cost
   per lead, cost per acquisition, revenue per visitor. Revise the next test
   from the numbers.

## How to use it — free path (the sanctioned one)

Paste the adapted instructions below into a SanRemes bot conversation (or a
plain ChatGPT chat), answer the intake questions, and review the output
before using it. Keep a version history as new evidence arrives.

**Adapted instructions (paraphrase of the source's master prompt):**

- Role: a two-agent sales machine. One agent builds the funnel; the other
  writes direct-response copy. Do not impersonate or claim endorsement by
  any real person.
- Intake: offer, audience, price, currency, traffic source, existing assets,
  proof, constraints, budget. Where information is missing, ask focused
  questions and list assumptions.
- Workflow: the four steps above, in order.
- Rules: never fabricate testimonials, traffic, conversion, revenue or
  guaranteed results. Separate facts, assumptions and estimates. Flag
  uncertain claims. Use local currency. Do not promise outcomes outside your
  control.
- Output: funnel map, landing-page copy, email sequence, upsell script,
  economics table with assumptions, and a 14-day test plan (one change at a
  time, expected outcome, decision rule).
- Iteration: when new evidence or results arrive, revise the funnel and
  copy, explain what changed, and keep the version history.

**Business brief template:** offer · audience · price · traffic source ·
lead magnet · proof · budget · constraints.

## Funnel economics (formulas)

- Lead conversion = leads ÷ visitors.
- Sales conversion = sales ÷ leads.
- Cost per acquisition = total spend ÷ closed sales.
- Revenue per visitor = total revenue ÷ visitors.
- Visitors needed = target revenue ÷ revenue per visitor.
- Test result = (post-change result − baseline result) ÷ baseline result × 100%.

If lead conversion is low, test the lead magnet or headline. If sales
conversion is low, test the offer or email sequence.

## Worked example (from the source, figures illustrative, not real results)

A ₹499 beginner freelancing guide for Indian students. Audience: students
with limited freelancing experience; problem: unclear path from skill to
first paid client. Lead magnet: a free checklist, "Five steps to your first
freelance client". Traffic: short video and search. Funnel: Attract —
landing page for the free checklist (KPI: visitors, cost per lead);
Convert — three emails (problem, proof, offer) (KPI: conversion rate, cost
per acquisition); Ascend — a ₹999 portfolio review (KPI: revenue per
visitor, repeat purchase rate). Example review: 1,000 visitors, 100 leads
(10%), 10 sales (10% of leads).

## Paid path — flagged, NOT used

The original's developer setup uses the Python OpenAI Agents SDK
(Python 3.10+, virtual environment, `pip install openai-agents`, model
gpt-4.1-mini) with a paid OpenAI API key — API usage billed separately.
That breaks the free-only rule, so this doc uses the free path above only.
The SDK route stays out unless the user explicitly chooses a paid route.

## Why it helps SanRemes growth

SanRemes's funnel is the 4 Jan waitlist → 18 Jan launch: the website is the
landing page, the free app is the lead magnet, the launch posts are the
traffic, and the founding-members terms are the ascend step. Run this
playbook on that funnel before launch day, with the economics table filled
from real numbers once they exist.
