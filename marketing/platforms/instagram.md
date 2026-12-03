# Instagram — playbook (EXTRA CAREFUL)

**Account:** Business/Creator account required for any API route; posting here
goes through the **logged-in browser** with his signed-in session. Do not
assume which handle — confirm it with the user per post batch.

## Why this page is strict

His @freshjobsindia account was **formally locked for 180 days** after posting
every 2 hours. Instagram never stated the cause, but the 2-hour cadence is the
likely trigger, and that schedule is permanently deleted. This playbook exists
so it never happens again.

## Limits (hard rules — non-negotiable)

- **Max 2 posts/day on this account, at least 4 hours apart** (enforced by
  `queue-check.mjs`). One reel a day is the normal pace.
- **Never** post every 2 hours, never bulk-post, never auto-follow/unfollow,
  never auto-like or auto-comment.
- No unattended login automation. If Instagram logs out or shows a
  checkpoint, stop and wait for the user.
- Low volume, human pacing: a reel takes time to make, and that is the point.

## How to post (logged-in browser)

Open instagram.com → Create → Reel → upload the vertical clip → caption
(hook first, website link in bio + in the caption) → Share. Check it rendered
on the profile grid, then log it in `results-log.md`.

The API alternative (Graph API Content Publishing) needs Meta App Review
(weeks) and a Business/Creator account; ~100 posts/24h is the cap, but the
cap is not the plan — 2/day is. Do not start App Review unless the user
orders it.

## Format

- Reels: vertical 1080x1920, ≤60s, captions burned (most people watch muted).
- Hook in the first 3 seconds. Tamil/Tanglish versions are separate posts.
- Best times (IST): 18:30–20:30, plus 12:30 lunch scroll.
- Use the hookscore + humanizer patterns from SanRemes's `instagram-agent`
  skill (`skills/instagram-agent`, `hookscore.py`).

## Risks

- A lock or checkpoint is a full stop, not a retry. Log the exact message.
- Reels that read as ads get buried. Proof first: show the bot working.
- Never post from a handle the user has not confirmed for this batch.
