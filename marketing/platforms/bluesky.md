# Bluesky — playbook

**Account:** his Bluesky account, via the logged-in browser.

## How to post (logged-in browser)

Open bsky.app → New post → text (+ video/image) → Post. Check it rendered,
log it in `results-log.md`.

## Limits (hard rules)

- **Max 2 posts/day on this account, at least 4 hours apart** (enforced by
  `queue-check.mjs`). Bluesky's open AT Protocol allows far more — the cap
  is not the plan; 2/day is.
- Every post links to https://sanremes-website.vercel.app/
- No auto-replies, no follow trains.

## Format

- Short text (300 chars). One idea, plain words.
- Video: same clip as elsewhere, re-titled.
- Best times (IST): 10:00 and 20:00.

## Notes

- Bluesky is the freest platform in this repo: free, open protocol, no
  approval, no paid tier. It is a good place to test hooks and to reach the
  open-source crowd.
- The audience is smaller and more technical — lead with "open source" and
  "free", not with growth language.
- The API route (AT Protocol) exists and is free, but browser posting is the
  plan — one posting method everywhere keeps the rules simple.
