# Threads — playbook

**Account:** his Threads profile, via the logged-in browser.

## How to post (logged-in browser)

Open threads.net → New post → text (+ video/image) → Post. Check it rendered,
log it in `results-log.md`.

## Limits (hard rules)

- **Max 2 posts/day on this account, at least 4 hours apart** (enforced by
  `queue-check.mjs`). Threads allows 250 posts/24h by API — the cap is not
  the plan; 2/day is.
- Every post links to https://sanremes-website.vercel.app/ (link in the post
  or in the profile, per Threads' format).
- No auto-replies, no follow trains.

## Format

- Short text, one idea. Threads rewards plain talk, not threads (ironic but
  true — a single sharp post beats a 10-post chain).
- Video: same vertical clip as Instagram, re-titled.
- Best times (IST): 12:30 and 19:00–20:00.

## Notes

- Threads is the lowest-friction platform in this repo: free, no paid tier,
  Meta App Review only if you ever switch to the API. It is a good place to
  test a hook before spending a reel on it.
- The API route (Threads API) exists but is not needed — browser posting is
  the plan.
