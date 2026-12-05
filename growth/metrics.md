# Growth metrics — definitions + how each number is collected

Recorded weekly (Sunday, with the queue review) in `metrics.csv`, from
free sources only. Nothing here costs money.

## North star: weekly active users (WAU)

**Definition:** a user who runs ≥1 bot in the week. WAU is the
monetisation threshold (1,000+ WAU) — it is the number the whole plan is
for.

**Honest caveat:** WAU is currently **uninstrumented** — there is no
telemetry in the app, so the threshold cannot be enforced or reported
yet. Until consent-based, privacy-respecting telemetry exists, use the
proxy: **release downloads + Discord weekly posters**. An honest proxy
beats an invented number. Do not write a WAU figure in `metrics.csv`
until it is measured; write `unknown`.

## Metrics

| Metric | Source (free) | Why it matters |
|---|---|---|
| GitHub stars / forks / watchers | GitHub repo Insights → Traffic; star-history.com (free) | Credibility threshold; stars are social proof, not users |
| Release downloads (.exe) | GitHub Releases download counts (per asset) | Closest proxy to installs; track per release |
| Weekly active users (WAU) | In-app, privacy-respecting (opt-in ping or bot-run count, with consent) — not yet built | The monetisation threshold (1,000+ WAU) |
| Activation | First-run funnel: installs → first bot run completed | If installs are high and first runs are low, the problem is onboarding, not marketing |
| Retention (D7/D30) | Same telemetry, or Discord/GitHub returnees | Stars measure a moment; retention measures a product |
| Issues/PRs, time-to-first-response | GitHub Insights | Reply <24h is part of the growth loop |
| Per-channel: views, saves/shares, CTR, followers/subs | YouTube Studio, Instagram Insights, X Analytics, dev.to stats, Reddit post scores | Judge each channel on its own signal (Reels on saves/shares, LinkedIn on saves, Shorts on CTR to the download link) |
| Referrers | GitHub Traffic → referring sites; UTM in every link | Answers "which post sent the downloads?" — without UTM, all growth looks like magic |
| Conversion: visitor → star, viewer → download | stars ÷ repo visitors (GitHub Traffic), downloads ÷ link clicks | A 0-star repo converts ~5% of visitors; if SanRemes is below that, fix the README before buying reach |

## UTM rule

Every link carries UTM: `?utm_source=<channel>&utm_medium=<format>&utm_campaign=<slug>`.
Examples: `?utm_source=youtube&utm_medium=shorts&utm_campaign=resume-bot`,
`?utm_source=linkedin&utm_medium=carousel&utm_campaign=placement-bots`.
The one exception is Show HN / dev subreddits, which link the repo
directly (no UTM needed — GitHub stars are the signal there).

## Targets for the first 12 weeks (directional, not promises)

100 stars (personal network) → 500 (launch window) → 1,000 (sustain);
first 20 installs → 200–500 downloads; WAU defined and measured from
week 4.

## Costs — explicitly out

X Premium (~$8/mo) and Hashnode Pro ($5/mo) are not used. Code-signing
(~$100+/yr) is a future cost flag, not a day-1 cost. Everything in this
plan is $0.
