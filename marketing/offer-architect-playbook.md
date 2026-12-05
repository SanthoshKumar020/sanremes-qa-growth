# Offer Architect playbook — adapted for SanRemes growth

**Status:** landed 2026-12-05 (branch `qa-growth-marketing-add`).
**Source:** adapted and summarized from BITBYYBIT, "AI Business Playbook",
guide 01/08, "Build your AI Offer Agent" (December 2026):
https://app.notion.com/p/42b8e4634c2a8084a6afd8dd0a89b976

The original is the creator's playbook, not SanRemes's own work — keep this
attribution and the source link in this doc. The instructions below are a
paraphrased adaptation (same structure and function, reworded), not a verbatim
copy. The original's copy-paste master prompt lives at the source link.

## What it is

An agent that turns one product or service into a complete, testable
commercial offer: clear value, pricing, bonuses and guarantees. Six stages:

Product → Value → Price → Bonuses → Guarantee → Final Offer.

## The six stages

1. **Product.** Who buys, what urgent problem, what exists already, exact
   deliverables. Output: a one-sentence product definition.
2. **Value.** Desired outcome, evidence it is achievable, expected time to
   benefit, customer effort. Raise usefulness, cut friction. Never invent
   proof.
3. **Price.** Cost per customer, target margin, willingness to pay.
   Price floor = variable cost ÷ (1 − target gross margin). Compare packages;
   validate through customer interviews.
4. **Bonuses.** Find what blocks purchase or implementation; add templates,
   onboarding or support that remove those blocks. Cost each bonus; no fake
   monetary valuations.
5. **Guarantee.** Eligibility, time window, exclusions, remedy, refund
   process. Cut uncertainty without promising outcomes outside your control.
6. **Final offer.** Audience, problem, deliverables, price, bonuses, terms,
   proof, call to action. Produces a short pitch, landing-page copy and a
   test plan.

Value heuristic (qualitative only, not a validated sales predictor):
desired outcome × perceived likelihood of success, relative to
time delay × effort and sacrifice.

## How to use it — free path (the sanctioned one)

Paste the adapted instructions below into a SanRemes bot conversation (or a
plain ChatGPT chat), answer the intake questions, and review the output
before using it. Keep a version history as new evidence arrives.

**Adapted instructions (paraphrase of the source's master prompt):**

- Role: independent offer strategist working from public value-based offer
  principles. Do not impersonate or claim endorsement by any real person.
- Intake: product, target audience, pain point, desired outcome, price,
  currency, variable cost, target gross margin, capacity, delivery method,
  competitors, evidence, constraints. Where information is missing, ask
  focused questions and list assumptions.
- Workflow: the six stages in order (above).
- Rules: never fabricate testimonials, scarcity, revenue, competitor data or
  guaranteed results. Separate facts, assumptions and estimates. Flag
  uncertain claims. Use local currency. Do not promise outcomes outside your
  control.
- Output: offer summary, buyer profile, value proposition, deliverables,
  pricing table with assumptions, bonuses with costs, guarantee terms, final
  pitch, landing-page copy, and a 14-day test plan.
- Iteration: when new evidence or results arrive, revise the offer, explain
  what changed, and keep the version history.

## Before-launch checklist

- Define the buyer and the urgent problem.
- Collect or identify real evidence.
- Calculate the price floor and margin.
- Check bonus costs and capacity.
- Write the guarantee terms and refund process.
- Test the offer with 5–10 target customers.
- Publish one version, then iterate from feedback.

## Common mistakes

- Promising results you cannot control.
- Bonuses that cost more than they are worth.
- Fake scarcity or invented proof.
- Pricing below the floor or without a margin calculation.
- Publishing before testing with real customers.

## Paid path — flagged, NOT used

The original's developer setup uses the Python OpenAI Agents SDK
(Python 3.10+, virtual environment, `pip install openai-agents`,
`offer-agent.py` using `from agents import Agent, Runner`, model
gpt-4.1-mini) with a paid OpenAI API key — API usage billed separately.
That breaks the free-only rule, so this doc uses the free path above only.
The SDK route stays out unless the user explicitly chooses a paid route.

## Why it helps SanRemes growth

SanRemes's own offer and pricing (free until 1,000+ weekly actives, then
Rs 199/mo or Rs 999 lifetime; Job Bot core never paywalled) was set by
discussion and never run through a structured offer workflow. Run this on
SanRemes itself first — pitch, pricing table, guarantee, test plan — then
consider an "Offer Architect" bot template in the SanRemes repo (that
template is a SanRemes-repo item, not a qa-growth item).
