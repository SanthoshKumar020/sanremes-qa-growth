# Checklist — dev.to + Hashnode

## The rule that costs you search traffic (one line)

Publish on your own domain first, wait until Google indexes it, then
cross-post with a canonical URL back to the original — otherwise the
copies outrank your own site.

## Pre-post checks

- [ ] Problem first, tool second. Every post ends with an explicit
      star/download CTA (website link + UTM).
- [ ] dev.to: max 4 tags; first tag is the main topic. Set `canonical_url`
      frontmatter. Hashnode: set the original-article URL field.
- [ ] Hashnode free tier only — Pro ($5/mo, custom domain) is out; the
      free blog or the Vercel site is enough.
- [ ] Pricing language checked: never "free forever" (see `growth/README.md`).
- [ ] Approved: `true` in the queue (user approval) before posting.

## Post format

- dev.to: short, code-led tutorials, comparisons, build retrospectives
  ("How I built a free AI resume bot in Electron", "SanRemes vs ChatGPT
  for placement prep — what I measured").
- Hashnode: long-form deep dives, series, opinionated essays.
- Submit the post to daily.dev as well (a single daily.dev post reached
  50K organic impressions for OpenLore).

## First 2 hours

- [ ] Reply to every comment.
- [ ] Do not dump all articles at once — publish gradually, a few per week.

## Measure (record in `growth/metrics.csv` + `queue.yaml` result)

Views, stars, downloads via UTM. Judge on slow, compounding search +
AI-citation traffic — a problem-solving post "can generate inbound traffic
for years". Cadence: 2 posts/month is the floor; 1/week is the stretch goal.
