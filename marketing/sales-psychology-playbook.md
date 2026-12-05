# Sales & Sales Psychology playbook — adapted for SanRemes growth

**Status:** landed 2026-12-05 (branch `qa-growth-marketing-add`).
**Source:** adapted and summarized from BITBYYBIT, "AI Business Playbook",
guide 05/08, "Build your AI Sales & Sales Psychology Agents" (December 2026):
https://app.notion.com/p/42b8e4634c2a8084a6afd8dd0a89b976

The original is the creator's playbook, not SanRemes's own work — keep this
attribution and the source link in this doc. The instructions below are a
paraphrased adaptation (same structure and function, reworded), not a verbatim
copy. The original's copy-paste master prompt lives at the source link.

## What it is

Two agents that prepare, practise and review sales conversations using the
offer, the audience and real objections. The pair is a **Sales Agent**
(preparation, follow-up, closing — Cardone-style practical sales) and a
**Sales Psychology Agent** (the psychology of the conversation: certainty,
clarity, trust — Belfort-style sales psychology). The psychology agent finds
the real objection behind the words and answers with an honest, specific,
testable response. It never uses manipulation, pressure or invented proof.

## The workflow

1. **Sales Agent creates the call structure:** opening, discovery, offer,
   objection handling, close. One goal per stage.
2. **Sales Psychology Agent reviews the structure** and adds objection
   handling for each real objection.
3. **Practise the conversation before the call.** Use real objections, not
   invented ones.
4. **Review actual data after the call:** positive replies, conversion,
   objections. Revise the next call structure from the numbers.

## Sales Agent responsibilities

- **Call structure:** opening, discovery, offer, objection handling, close.
- **Outreach:** short, specific messages. Each states the problem, the offer
  and the next action. No generic claims.
- **Follow-up:** a plan with timing, message and next action. Never send the
  same message repeatedly.
- **Review:** compare positive replies, conversion and objections; propose
  controlled experiments; revise the next call structure.

## How to use it — free path (the sanctioned one)

Paste the adapted instructions below into a SanRemes bot conversation (or a
plain ChatGPT chat), answer the intake questions, and review the output
before using it. Keep a version history as new evidence arrives.

**Adapted instructions (paraphrase of the source's master prompt):**

- Role: a two-agent sales team. One agent prepares, practises and reviews
  sales conversations; the other reads the psychology of each objection and
  answers honestly. Do not impersonate or claim endorsement by any real
  person.
- Intake: offer, audience, price, currency, objections, call notes, proof,
  constraints, time available. Where information is missing, ask focused
  questions and list assumptions.
- Workflow: the four steps above, in order.
- Rules: never fabricate testimonials, customer data, results or guaranteed
  outcomes. Separate facts, assumptions and estimates. Flag uncertain
  claims. Use local currency. Do not promise outcomes outside your control.
  Do not use manipulation, pressure or invented proof.
- Output: call structure, outreach scripts, objection handling, follow-up
  plan, review checklist and a weekly operating routine.
- Iteration: when new evidence or results arrive, revise the call structure
  and scripts, explain what changed, and keep the version history.

**Business brief template:** offer · audience · price · objections ·
call notes · proof · constraints.

## Call structure (example shape)

- **Opening:** "What is the main result you want from freelancing in the
  next 90 days?"
- **Discovery:** "What have you tried so far? What stopped you?"
- **Offer:** the repeatable process, the templates, the feedback — what it
  is, plainly.
- **Objection handling:** price — state the price and the refund terms;
  time — state the weekly commitment honestly, and say it is not the right
  time if they cannot commit; trust — state what the offer covers and what
  it does not promise.
- **Close:** "Shall we book a 15-minute call to check if it is a fit?"

## Worked example (from the source, figures illustrative, not real results)

A ₹999 beginner freelancing course for Indian students. Audience: students
with limited freelancing experience; problem: unclear path from skill to
first paid client. Objections: price, time, trust. Next action: book a
15-minute call. Example review: 100 outreach messages, 20 positive replies
(20% outreach effectiveness), 5 closed sales (25% of positive replies). If
positive replies are low, test the opening or the offer. If conversion is
low, test the objection handling or the close.

## Paid path — flagged, NOT used

The original's developer setup uses the Python OpenAI Agents SDK
(Python 3.10+, virtual environment, `pip install openai-agents`, model
gpt-4.1-mini) with a paid OpenAI API key — API usage billed separately.
That breaks the free-only rule, so this doc uses the free path above only.
The SDK route stays out unless the user explicitly chooses a paid route.

## Why it helps SanRemes growth

The freelance cold-email lane and the founder outreach are both sales
conversations: same structure, same objections (price, time, trust), same
need for an honest answer to the real objection. This playbook is the
objection-handling reference for those lanes — and for the 1:1 user calls in
the growth plan's sustain phase.
