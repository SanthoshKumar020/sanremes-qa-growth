# LinkedIn — playbook

**Account:** his personal profile (Santhoshkumar Karthikeyan). Posting as a
person, not a Company page.

## How to post (logged-in browser only)

Same pattern as the existing LinkedIn outreach sweeps: the agent works in the
browser with his signed-in session. No API as the primary route — the
Community Management API needs partner (MDP) approval, and posting as a
person is restricted (dev tier 500 req/app + 100/member/day, expires ≤12
months; market estimate ~$699/mo for entry). Do not apply for it unless the
user orders it.

Steps: open linkedin.com → Start a post → attach the video/image → paste the
caption (hook first, website link at the end) → Post. Do it once, check it
rendered, log it in `results-log.md`.

## Limits (hard rules)

- **Max 2 posts/day on this account, at least 4 hours apart** (enforced by
  `queue-check.mjs`). In practice, 1/day is enough on LinkedIn.
- Never send connection requests or DMs from a marketing run. The outreach
  sweeps are a separate job with their own rules (including the blocklist:
  Tejasree, Shobika T, Ajay Sellappan — never message them).
- Never ask for phone numbers in DMs. Never post the same content twice.

## Format

- Video: landscape or square, ≤90s, captions burned. LinkedIn mutes autoplay.
- Text posts: hook in the first 2 lines (the rest hides behind "see more").
- Best times (IST): 10:00–11:00 and 18:00–19:00, weekdays. Recruiters and
  job seekers scroll before work and after it.

## What good looks like

A LinkedIn post proves a work outcome: "the bot applied for the job" with the
screen recording as evidence. The audience is recruiters, engineers, and job
seekers — write for them, not for other AI builders. End with the website
link, never with "DM me".

## Risks

- A checkpoint ("confirm you're human") stops the run. Do not retry around
  it — log it and wait for the user.
- Aggressive posting or engagement bait gets reach throttled. Quality over
  volume, always.
