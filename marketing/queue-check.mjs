#!/usr/bin/env node
// marketing/queue-check.mjs — enforces the marketing hard rules on queue.json.
// Usage: node marketing/queue-check.mjs [--help] [--queue <path>]
// Exit 0 = queue obeys every rule. Exit 1 = violation (message says which).
// Rules enforced:
//   1. Every post links to https://sanremes-website.vercel.app/ (never the GitHub repo).
//   2. Max 2 posts/day per account, at least 4 hours apart.
//   3. Every post needs "approved": true (until the user explicitly says otherwise).
//   4. Platform must have a playbook in marketing/platforms/.
//   5. Every post has date, time, platform, account, feature, format, hook, caption, link.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const WEBSITE = "https://sanremes-website.vercel.app/";
const KNOWN_PLATFORMS = ["linkedin", "instagram", "reddit", "x", "youtube", "threads", "bluesky"];
const REQUIRED_FIELDS = ["date", "time", "platform", "account", "feature", "format", "hook", "caption", "link"];
const MIN_GAP_MINUTES = 240; // at least 4 hours apart per account per day
const MAX_PER_DAY = 2;

const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log("Usage: node marketing/queue-check.mjs [--help] [--queue <path>]");
  console.log("Enforces: website link only; max 2 posts/day/account, >=4h apart;");
  console.log("approval required; platform must have a playbook; all fields present.");
  process.exit(0);
}
let queuePath = join(dir, "queue.json");
const qi = args.indexOf("--queue");
if (qi !== -1) queuePath = args[qi + 1];

const errors = [];
const queue = JSON.parse(readFileSync(queuePath, "utf8"));
const posts = queue.posts ?? [];
if (!Array.isArray(posts)) { console.error("FAIL: queue.json has no 'posts' array."); process.exit(1); }

posts.forEach((p, i) => {
  const tag = `post #${i + 1} (${p.date ?? "?"} ${p.time ?? "?"} ${p.platform ?? "?"})`;
  for (const f of REQUIRED_FIELDS) {
    if (!p[f] || String(p[f]).trim() === "") errors.push(`${tag}: missing field "${f}".`);
  }
  if (p.link && !p.link.startsWith(WEBSITE)) {
    errors.push(`${tag}: link must start with ${WEBSITE} — got "${p.link}". Never link to the GitHub repo.`);
  }
  if (p.platform && !KNOWN_PLATFORMS.includes(p.platform)) {
    errors.push(`${tag}: unknown platform "${p.platform}" — no playbook in marketing/platforms/.`);
  } else if (p.platform && !existsSync(join(dir, "platforms", `${p.platform}.md`))) {
    errors.push(`${tag}: playbook missing: marketing/platforms/${p.platform}.md.`);
  }
  if (p.approved !== true) {
    errors.push(`${tag}: not approved yet ("approved" must be true — the user approves each post until he says otherwise).`);
  }
  if (p.date && !/^\d{4}-\d{2}-\d{2}$/.test(p.date)) errors.push(`${tag}: date must be YYYY-MM-DD.`);
  if (p.time && !/^\d{2}:\d{2}$/.test(p.time)) errors.push(`${tag}: time must be HH:MM (24h).`);
});

// Per-account daily volume + spacing.
const byAccountDay = new Map();
for (const p of posts) {
  if (!p.date || !p.account) continue;
  const key = `${p.account}|${p.date}`;
  if (!byAccountDay.has(key)) byAccountDay.set(key, []);
  byAccountDay.get(key).push(p);
}
for (const [key, day] of byAccountDay) {
  if (day.length > MAX_PER_DAY) {
    errors.push(`${key}: ${day.length} posts in one day — max is ${MAX_PER_DAY} per account per day.`);
  }
  const times = day.map((p) => p.time).filter(Boolean).sort();
  for (let j = 1; j < times.length; j++) {
    const [h1, m1] = times[j - 1].split(":").map(Number);
    const [h2, m2] = times[j].split(":").map(Number);
    const gap = h2 * 60 + m2 - (h1 * 60 + m1);
    if (gap < MIN_GAP_MINUTES) {
      errors.push(`${key}: posts at ${times[j - 1]} and ${times[j]} are only ${gap} min apart — need >= ${MIN_GAP_MINUTES} min.`);
    }
  }
}

if (errors.length > 0) {
  console.error(`FAIL: ${errors.length} rule violation(s) in ${queuePath}:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`PASS: ${posts.length} post(s) in queue obey every hard rule.`);
