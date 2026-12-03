# YouTube — playbook

**Account:** his YouTube channel, via the logged-in browser (YouTube Studio).

## How to post (logged-in browser)

Open studio.youtube.com → Create → Upload video → title, description (website
link first line), thumbnail → Publish. Check it is public and playable, log it
in `results-log.md`.

## Limits (hard rules)

- **Max 2 posts/day on this account, at least 4 hours apart** (enforced by
  `queue-check.mjs`). In practice YouTube is 2–3 videos a **week** — it is a
  long-form channel, not a daily feed.
- Default Data API quota: 10,000 units/day; an upload costs 1,600 units, so
  ~6 uploads/day is the ceiling even by API. The calendar never comes close.
- Every description starts with https://sanremes-website.vercel.app/

## Format

- Shorts: vertical 1080x1920, ≤60s — same clip as the Instagram reel, new
  title. Do not upload the identical file with the identical title everywhere
  on the same day; space them.
- Long-form: 3–4 min walkthroughs (calendar days 4, 9, 14). Screen recording
  + voiceover is ideal, but the user has no working microphone — use burned
  captions and on-screen text instead. Never fake a voiceover.
- Titles: plain and searchable ("I built a free AI app that applies for
  jobs"), not clickbait.

## Risks

- Unverified apps upload as private. Confirm the channel is verified before
  the first upload.
- A copyright claim on background music: use no music, or YouTube's own audio
  library only.
