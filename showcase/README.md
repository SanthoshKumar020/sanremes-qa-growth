# Showcase pipeline — record → render → approve → post

The semi-automated video pipeline that markets SanRemes: screen-record the
real app doing a real job, render it into a finished vertical clip, approve
it, then post it to Instagram Reels / YouTube Shorts / LinkedIn. One bot per
clip, one job per video. Target: **3–5 finished Shorts/week, 1–2 hours
each**. Batch it: record 3 demos in one sitting → render/caption overnight
→ review + schedule all 3 in one session.

Everything here is free (electricity and time only). No CapCut, no paid
API, no paid scheduler.

## The honest limits — read first

- **Recording needs a logged-in, unlocked Windows session with the screen
  on.** OBS records the visible SanRemes window; it cannot run headless,
  locked, or after an RDP disconnect. Schedule recordings while you are at
  the machine. The render step (ffmpeg / captions / TTS) is the part that
  can run overnight unattended.
- **Posting is a separate explicit step.** A rendered clip is never posted
  without approval: the render manifest carries `approved: false` until
  you approve it in the tester app (Showcase section), and `post.mjs`
  refuses unapproved clips. Approving is the confirmation — there is no
  second prompt.
- **Accounts: Instagram exists, the rest are PENDING.** `@sanremes.app`
  was created 2026-12-05 and verified live
  (https://www.instagram.com/sanremes.app/) — 0 posts so far. It still
  needs a Professional (Business/Creator) account + a token on the laptop
  before the Graph API can publish, so `accounts.yaml` keeps it
  `configured: false` and the post step still refuses. Reddit `u/SanRemes`
  is still being created. The post step refuses cleanly until an account
  is `ready` + `configured` with a token on the laptop. Nothing here
  pretends an account is live.
- **X is MANUAL ONLY.** Its API is paid, so no X auto-poster is built.
  Post by hand or with X's native scheduler.
- **Never built, never will be without a separate order:** auto-follow /
  like / comment, mass DMs, password-sharing bots, scripting a platform's
  website. Those get accounts suspended — the @freshjobsindia lock (180
  days, Dec 2026) is what happens when the 2-posts/day rule is broken.

## Layout

```
showcase/
  README.md                  — this file
  accounts.yaml              — posting accounts (all pending; tokens are env vars, never here)
  scenarios/                 — one YAML per clip (script, captions, record steps, post text)
    resume-bot.yaml          — 30–60s video, from growth/content/drafts/01 (queue q-009)
    placement-bots-carousel.yaml — LinkedIn carousel, from drafts/02 (queue q-011)
  record/
    obs-setup.md             — one-time OBS setup (scene, 1080p30, WebSocket server)
    record.sh                — start/stop/status via obsws-cli (laptop-side)
  render/
    render.mjs               — edit pipeline: crop 1080x1920, burn captions, optional TTS
    captions.sh              — faster-whisper wrapper (small.en/medium.en only)
  post/
    post.mjs                 — the gate + dispatcher (refuses, --check, --dry-run)
    instagram.mjs            — Instagram Graph API (Reels: container → poll → publish)
    youtube.mjs              — YouTube Data API v3 videos.insert (vertical ≤3min = Short)
    linkedin.mjs             — LinkedIn Posts API (own profile only, video upload + post)
  lib/
    yaml.mjs                 — minimal YAML parser (no dependencies)
    accounts.mjs             — accounts loader + the ready gate (+ --json for the app)
    scenarios.mjs            — scenario list (+ --json for the app)
  test/
    render-synth.sh          — synthetic render test (11 checks, runs on this VM)
    post-gates.sh            — post gate tests (10 checks, nothing posts)
  raw/  out/  runs/          — recordings, rendered clips, record state (git-ignored)
```

## One-time setup (laptop)

1. `winget install OBSProject.OBSStudio` + `winget install ffmpeg`
2. `pip install obsws-cli faster-whisper` (Python 3.10+)
3. OBS: follow `record/obs-setup.md` — scene `SanRemes demo`, 1920×1080
   30fps, WebSocket server on, recording path = this repo's `showcase/raw/`.
4. Optional narration: install Piper TTS and set `PIPER_VOICE` to a voice
   model path (e.g. `en_US-lessac-medium`). Without it, clips render with
   no audio track — fine, captions carry the message (most viewers watch
   muted).
5. Optional auto-captions: `faster-whisper` (above). Without it, the
   render uses the scenario's own caption lines. Never `large-v3` on this
   laptop (3.1 GB model, ~4.2 GB RAM — does not fit 7.2 GB alongside
   OBS + Electron); `captions.sh` refuses it.

## Running it

From the tester app (Showcase section) or from a terminal in the repo root:

```
# 1. Record (laptop, screen unlocked, OBS open)
bash showcase/record/record.sh start resume-bot
# ...do the steps in showcase/scenarios/resume-bot.yaml...
bash showcase/record/record.sh stop
# newest take is in showcase/raw/ — rename it resume-bot-2026-12-07.mp4

# 2. Render (can run overnight)
node showcase/render/render.mjs --scenario resume-bot \
  --input showcase/raw/resume-bot-2026-12-07.mp4 --out showcase/out
# --fit pad keeps the whole UI visible (blurred background) instead of
# cropping; --captions auto uses faster-whisper when installed.

# 3. Approve (in the app, or edit the manifest's approved: false -> true)
# 4. Post (one platform at a time; --dry-run previews, --check gates only)
node showcase/post/post.mjs --platform instagram \
  --file showcase/out/resume-bot-2026-12-07.mp4 --dry-run
node showcase/post/post.mjs --platform instagram \
  --file showcase/out/resume-bot-2026-12-07.mp4
```

Tokens (env vars on the laptop, never in a file in this repo):
Instagram `IG_ACCESS_TOKEN` + `IG_USER_ID` (Graph API, Professional
account); YouTube `YT_CLIENT_ID` + `YT_CLIENT_SECRET` + `YT_REFRESH_TOKEN`
(`youtube.upload` scope); LinkedIn `LINKEDIN_ACCESS_TOKEN` +
`LINKEDIN_PERSON_URN` (`w_member_social`, 60 days — budget 15 min/month
for re-auth). Instagram also needs the video at a public https URL —
set `public_url` in the manifest (e.g. a public file on the Vercel site);
localhost will not work.

## Adding a scenario

Copy `scenarios/resume-bot.yaml`, change the id/title/hook/captions/record
steps/post text, and keep it honest: record the real app, one job per
video, no staged results (cut the slow middle, never fake the output).
Video scenarios render; `format: carousel` scenarios (LinkedIn document
posts) are assembled from screenshots and posted by hand — the document
uploader is not built.

## What was verified here vs what needs the laptop

Verified on this VM (no display, no OBS, no tokens, no accounts):
`bash showcase/test/render-synth.sh` (11 checks — synthetic 6s input →
1080×1920 clip, captions burned, manifest) and
`bash showcase/test/post-gates.sh` (10 checks — every refusal path +
dry-run preview) plus the desktop unit tests (`pnpm test`).

NOT verified here, laptop checks for the user:
- OBS record start/stop against the real app (needs his unlocked session).
- faster-whisper captions on a real clip (needs the model download).
- Piper narration (needs the voice model).
- A live post to any platform (needs the account to exist + a token).
- The tester app's Showcase section buttons on real Windows.

## Deliberately left out

- **CapCut** — no CLI/API for automation; auto-captions are Pro
  ($19.99/mo) and free exports are watermarked. ffmpeg does the edit.
- **X auto-poster** — API is paid. Manual only.
- **Auth / payments / users list in SanRemes** — the research is explicit:
  do not build them before users (login wall + DPDP duties + webhook
  secrets for ~2–5 future payers per 100 users). Email/waitlist capture
  on the website first; Supabase Auth at ~50–100 weekly actives;
  Razorpay at ~500–1,000. That work is separate from this pipeline.
- **Investor outreach** — SanRemes has 0 users and 0 revenue; it is not
  fundable yet. The showcase feeds jobs + freelance first (the fastest
  money paths), then the waitlist, then fundraising.
