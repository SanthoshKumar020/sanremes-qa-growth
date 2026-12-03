# X — playbook

**Account:** his X account, via the logged-in browser.

## How to post (logged-in browser)

Open x.com → compose → attach video/image → caption → Post. Check it rendered,
log it in `results-log.md`. The API route is paid and is not the plan.

## Cost warning (flag it every time)

X has been **pay-per-use since April 2026**: about **$0.20 per post with a
link** (~$0.015 per post without one; free tier ~500 posts/month — verify at
setup, the numbers move). A link post costs money. Two link posts a day is
~$12/month. The user should know that before the first post — it is the only
platform in this repo where posting itself has a price.

## Limits (hard rules)

- **Max 2 posts/day on this account, at least 4 hours apart** (enforced by
  `queue-check.mjs`).
- Every post links to https://sanremes-website.vercel.app/ — and that link
  is what makes the post cost $0.20. Keep it anyway; a post without the link
  sends people nowhere.
- No auto-replies, no auto-follows, no engagement pods.

## Format

- Video ≤2:20, captions burned. Hook in the first line — X truncates fast.
- Short, plain sentences. One idea per post.
- Best times (IST): 09:00–10:00 and 20:00–21:00.

## Risks

- A checkpoint or lock stops the run. Log it, do not retry around it.
- X throttles accounts that post identical text repeatedly. Vary the hook.
