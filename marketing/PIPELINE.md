# Marketing pipeline — record → edit → hook → queue → post

One feature becomes one post. The pipeline is the same every time; only the
feature and the platform change.

## The five steps

### 1. Pick a feature (from `marketing/calendar.md`)
One feature, one proof. The calendar already pairs each day with a feature and
a hook. Never post a feature list — one post, one thing the app does, shown
working.

### 2. Record it (laptop only)
`./marketing/record.sh <feature> <seconds>` — ffmpeg screen capture of the
SanRemes desktop on his Windows laptop. 60 seconds max for a reel, 30 for a
short. This step **cannot run on the Linux VM** — the script refuses there.
Record the real app doing the real thing (Job Bot applying, the Company
workspace running), not a slide deck about it.

### 3. Edit it
`./marketing/edit.sh <input> <output> [--vertical|--landscape] [--srt captions.srt]`
— trim to the proof, scale to the platform's format, burn captions if you have
them. For composed videos (title cards, multi-clip stories) use SanRemes's
**hyperframes** skill instead of hand-cutting ffmpeg.
- Reels/Shorts/TikTok: vertical 1080x1920, ≤60s, captions burned (most people
  watch muted).
- LinkedIn/X/Threads: landscape or square, ≤90s, captions burned.
- Tamil subtitles: keep each line under ~18 characters; the subtitle font
  renders ~4x larger than the value you set (learned the hard way).

### 4. Write the hook + caption
Use SanRemes's **humanizer** + **hookscore** (inside the `instagram-agent`
skill) patterns:
- Hook in the first 3 seconds / first line. Proof first: "Watch it apply for
  the job" beats "SanRemes has 301 bots".
- One idea per caption. Say what it does, who it is for, what it costs (₹0).
- End with the link: https://sanremes-website.vercel.app/
- Never invent numbers, testimonials, or promises. Never promise a job.

### 5. Queue it, then post it
- Add the entry to `marketing/queue.json`.
- Run `node marketing/queue-check.mjs`. It must pass — it enforces the hard
  rules below. A queue that fails the check does not post.
- Post through the user's **logged-in browser** session, following the
  platform playbook in `marketing/platforms/`. Reddit is manual by design:
  the agent prepares the post, **he** posts it.

## Hard rules (enforced by `queue-check.mjs`, not by good intentions)

1. **MAX 2 posts/day per account, spaced at least 4 hours apart.**
   The @freshjobsindia account was locked for 180 days after every-2-hour
   posting. That cadence is gone and must never return.
2. **Approval required.** Nothing posts without the user's approval until he
   explicitly says otherwise. Each queue entry needs `"approved": true`.
3. **Every post links to https://sanremes-website.vercel.app/.** Never to the
   GitHub repo.
4. **Logged-in browser only.** No API as the primary route, no unattended
   login automation. If a platform logs out or asks for 2FA, the run stops
   and waits for him.
5. **Respect the platform.** Each playbook's limits and rules win over the
   calendar. If a platform is having a bad day (checkpoint, lock, rate limit),
   skip the post and log it — do not retry around the block.

## What "good" looks like

A good post proves one thing in under a minute and sends the viewer to the
website. A bad post lists features, links to GitHub, or reads like an ad.
The founder demand test showed demand is the bottleneck — marketing sells the
outcome (a job), not the feature list.

## Results

After every post, log it in `marketing/results-log.md` (date, platform, post,
views/likes/follows, what worked). The next 14 days of calendar are written
from the last 14 days of results.
