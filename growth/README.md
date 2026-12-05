# growth/ — the SanRemes marketing system, in the repo

Growth lives in the repo so it is versioned, reviewable, and survivable if
the laptop dies. All Markdown/YAML/CSV — no new paid tool.

## Ranked channels (from the 2026-12-05 deep research)

| Rank | Channel | Why for SanRemes |
|---|---|---|
| 1 | YouTube Shorts + long-form | India's largest reach; screen-recorded demos are the native format |
| 2 | Instagram Reels | Default short-video home for Indian students after the TikTok ban |
| 3 | Reddit (niche subs) | Best-evidenced star engine; also the most dangerous — earn it, don't blast it |
| 4 | Hacker News — Show HN | One shot, timed; stars, not student downloads |
| 5 | dev.to + Hashnode (+ daily.dev) | Free, SEO + AI-citation, compounding for years |
| 6 | Product Hunt | One launch day, later — after 10–50 real users |
| 7 | X | Build-in-public, replies-first; supporting channel for launches |
| 8 | LinkedIn — personal profile only | Students/job-seekers are there; never a Company Page |
| 9 | Discord / GitHub Discussions | Retention, not acquisition — only after ~20 active users |
| — | TikTok | **Do not use.** Banned in India since June 2020, still banned. |

Full research: `~/workspace/research_notes/sanremes-marketing-growth-20261205-0818/report.md`
(and the plan page, artifact `sanremes-marketing-and-growth-plan`).

## Hard rules (non-negotiable)

- **Download links go to the website** — https://sanremes-website.vercel.app/
  — never the .exe directly. **Exception:** Show HN and dev subreddits link
  the GitHub repo (https://github.com/SanthoshKumar020/SanRemes) — those
  audiences expect a repo link, and repos convert to stars. Nothing else
  links the repo.
- **Every post needs the user's approval** before it goes out. In
  `marketing/queue.json` that is `"approved": true`; in `queue.yaml` it is
  `approved: true`. Nothing posts on `approved: false`.
- **Max 2 posts/day per account, at least 4 hours apart** (enforced by
  `marketing/queue-check.mjs` for the live queue). One reel a day is the
  normal pace. Never post every 2 hours — that locked @freshjobsindia for
  180 days.
- **Pricing language:** never write "free forever". The accurate line is:
  free until 1,000+ weekly actives, then Rs 199/mo or Rs 999 lifetime;
  Job Bot core stays free.
- **No TikTok, no paid tools.** Everything in this plan is $0. X Premium,
  Hashnode Pro and code-signing are explicitly out (see `metrics.md`).
- **All footage is original** — screen-record the real app, own voiceover,
  own graphics. Never repost another creator's Reel/carousel, never
  download-and-reupload TikTok clips (2026 originality rules cut
  non-follower discovery for aggregator accounts).
- **Reddit is earned, not blasted.** 2–3 weeks of genuine participation
  before any launch post; promo ≤10% of activity in a sub; at most one
  promotional post per sub per month; never the same link across many subs;
  always disclose "I built this".

## How the two queues relate

- `marketing/queue.json` is the **live posting queue** — enforced by
  `marketing/queue-check.mjs` (website link only, max 2/day, approval
  required). A post only goes out from there.
- `growth/queue.yaml` is the **planning queue** — seeded from the 12-week
  plan. When an item is ready to post, copy it into `marketing/queue.json`
  (with `approved: false`) and let the checker enforce the rules.
- `growth/calendar.md` is the 12-week plan. `growth/metrics.csv` is the
  weekly scoreboard. `growth/checklists/` is the per-platform defence
  against getting an account banned.

## Working the queue (Monday, 15 min)

1. Move one item to `posted`, record the result (link, views, clicks,
   stars, downloads) within 7 days.
2. Promote the idea to a series or kill it, based on the result.
3. Keep at most 3 items in `drafted`, 1 in `scheduled` per channel per
   week. A queue with 40 ideas and no dates is a wish list; a queue with
   3 dated items is a plan.

## Definition of done for a content item

Script written → recorded → posted → link + UTM recorded in `queue.yaml` →
result recorded within 7 days → idea promoted to a series or killed.
No result recorded = the item is not done.

## Files

- `queue.yaml` — the marketing queue (single source of truth for the plan)
- `calendar.md` — 12-week content calendar
- `metrics.csv` — weekly snapshot (stars, forks, downloads, WAU, followers)
- `metrics.md` — definitions + how each number is collected
- `accounts.md` — account status (which handles exist, which are pending)
- `checklists/` — one checklist per platform
- `content/ideas.md` — backlog of video/post ideas, one line each
- `content/drafts/` — one .md per post/video (script + caption + UTM)
