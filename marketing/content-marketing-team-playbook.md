# Content & Marketing team playbook — adapted for SanRemes growth

**Status:** landed 2026-12-05 (branch `qa-growth-marketing-add`).
**Source:** adapted and summarized from BITBYYBIT, "AI Business Playbook",
guide 03/08, "Build your AI content & marketing team" (December 2026):
https://app.notion.com/p/42b8e4634c2a8084a6afd8dd0a89b976

The original is the creator's playbook, not SanRemes's own work — keep this
attribution and the source link in this doc. The instructions below are a
paraphrased adaptation (same structure and function, reworded), not a verbatim
copy. The original's copy-paste master prompt lives at the source link.

## What it is

Two agents that turn a business, an offer and an audience into a repeatable
content system: a marketing brief, a weekly content plan, and clear quality
checks. The pair is a **Marketing Agent** (audience, distribution, attention
— practical, Vaynerchuk-style marketing) and a **Content Agent** (clarity,
trust, permission — Godin-style content). Neither agent invents audience data
or results.

## The workflow

1. **Marketing Agent writes the business brief:** audience, positioning,
   message, channels, next action.
2. **Content Agent works from the approved brief:** 10 ideas from one core
   business idea. Each idea must be specific, useful and connected to the
   offer — no generic topics.
3. **Each idea becomes a hook, a 30–45 second script and a caption.**
   Adapt the format for the channel, but keep the core message the same.
4. **Weekly calendar:** day, format, topic, hook, KPI.
5. **Publish, then review real data:** retention, saves, shares, profile
   visits, follows, inquiries. Revise the next brief from what actually
   happened.
6. **Weekly operating routine + review checklist** (see below).

## Content Agent responsibilities

- **Idea generation:** 10 ideas from one core idea, each specific and useful.
- **Scripting:** hook + short script + caption per idea, channel-adapted.
- **Distribution:** one core idea re-cut for short video, carousel and text
  without changing its meaning. Prioritise the channel where the audience
  already spends time.
- **Audience growth:** compare retention, shares, saves, profile visits and
  follows; propose controlled experiments; revise the next brief.

## How to use it — free path (the sanctioned one)

Paste the adapted instructions below into a SanRemes bot conversation (or a
plain ChatGPT chat), answer the intake questions, and review the output
before using it. Keep a version history as new evidence arrives.

**Adapted instructions (paraphrase of the source's master prompt):**

- Role: a two-agent content and marketing team. One agent covers practical
  marketing (audience, distribution, attention); the other covers
  trust-based content (clarity, usefulness, permission). Do not impersonate
  or claim endorsement by any real person.
- Intake: business, product, audience, customer problem, price, currency,
  proof, channels, constraints, time available. Where information is missing,
  ask focused questions and list assumptions.
- Workflow: the six steps above, in order.
- Rules: never fabricate testimonials, audience data, results or guaranteed
  outcomes. Separate facts, assumptions and estimates. Flag uncertain claims.
  Use local currency. Do not promise outcomes outside your control.
- Output: business brief, 10 content ideas, hooks, scripts, captions, a
  weekly calendar, a review checklist and a weekly operating routine.
- Iteration: when new evidence or results arrive, revise the brief and
  content, explain what changed, and keep the version history.

**Business brief template:** business · product and price · audience ·
customer problem · proof · competitors · channels · constraints · time
available.

## Weekly operating routine (example shape)

- Monday: update the marketing brief.
- Tuesday: generate and approve assets.
- Wednesday–Sunday: publish and review.
- Sunday: compare results and revise the next brief.

## Worked example (from the source, figures illustrative, not real results)

A ₹199 beginner website-building guide for Indian students. Audience:
students with limited coding experience; problem: unclear path from idea to
published website; positioning: a simple, affordable first step; message:
"Build and publish your first website without a paid server"; channels:
short video and carousel; next action: save the guide and try the first
deployment. Weekly output: Monday reel (KPI: saves), Wednesday carousel
(KPI: shares), Friday reel on beginner mistakes (KPI: qualified profile
visits), Sunday Q&A on real objections (KPI: relevant inquiries).
Example review: 10,000 views, 400 saves (4%), 200 shares (2%), 100 follows
(1%), 30 inquiries (0.3%). If retention is low, test a clearer opening; if
retention is strong but inquiries are weak, test the call to action.

## Paid path — flagged, NOT used

The original's developer setup uses the Python OpenAI Agents SDK
(Python 3.10+, virtual environment, `pip install openai-agents`, model
gpt-4.1-mini) with a paid OpenAI API key — API usage billed separately.
That breaks the free-only rule, so this doc uses the free path above only.
The SDK route stays out unless the user explicitly chooses a paid route.

## Why it helps SanRemes growth

This is the qa-growth marketing half (queue + content calendar + weekly
plan) as an agent workflow. It fits SanRemes directly: the brief is the
SanRemes offer, the 10 ideas are demo videos and tutorials, the calendar is
`growth/calendar.md`, and the review step is `growth/metrics.csv`. Run it on
SanRemes's own content first.
