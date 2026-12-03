# Reddit — playbook (MANUAL BY DESIGN)

**Rule: the agent prepares the post. The user posts it himself. Never automate
a Reddit post.**

## Why manual

- Reddit stopped accepting **new public API requests on 31 Oct 2026**, and the
  remaining public API access ends **March 2027**. Commercial access costs
  ~$12,000/year. There is no API route for a new automation app.
- Subreddits have their own self-promotion rules, karma/age minimums, and
  moderators who remove spam fast. A bot cannot judge those. A human can.

## How it works

1. The agent picks the subreddit, writes the post (title + body), and puts it
   in `queue.json` with `"platform": "reddit"` and the draft text.
2. `queue-check.mjs` validates the queue entry like any other post.
3. The **user** opens Reddit in his own browser, pastes the draft, and posts
   it. He confirms it is live, and the agent logs it in `results-log.md`.

## Subreddit rules (check before every post)

- Read the subreddit's rules in the sidebar before drafting. If it bans
  self-promotion, do not post there — pick another one.
- Good fits to try first: r/SideProject, r/opensource, r/India (check rules),
  r/learnprogramming, r/cscareerquestions (check rules). Each has different
  rules; verify each time, do not assume.
- Be honest in the title: "I built a free tool that applies for jobs" beats
  "The #1 AI agent revolutionising hiring".
- Answer comments yourself. A Reddit post with no replies from the author
  dies fast.

## Format

- Text post with a story, not a link dump. Put the website link at the end:
  https://sanremes-website.vercel.app/
- One post per subreddit, never cross-post the same text to five places at once.

## Risks

- A removed post or a subreddit ban is logged in `results-log.md` with the
  exact message. Do not re-post a removed post.
- Karma/age gates: if his account cannot post in a subreddit yet, note it and
  move on — do not farm karma.
