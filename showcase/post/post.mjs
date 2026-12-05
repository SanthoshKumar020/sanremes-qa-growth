// Showcase post — publishes a RENDERED clip to one platform, or refuses.
// This is a SEPARATE, explicit step from rendering. A rendered clip is never
// posted without approval: the render manifest carries approved: false until
// the user approves it in the tester app (or by editing the manifest), and
// this script refuses unapproved clips. It also refuses when the account is
// not configured (see showcase/accounts.yaml), when the file breaks a
// platform limit, and for anything the research forbids (X auto-posting,
// engagement bots, password-sharing tools — none of those exist here).
//
//   node showcase/post/post.mjs --platform instagram --file showcase/out/resume-bot-2026-12-07.mp4 [--dry-run] [--check]
//   node showcase/post/post.mjs --platform youtube --file <clip.mp4> [--caption-file <txt>]
//
// Tokens come from environment variables only (see accounts.yaml token_env).
// Exit codes: 0 posted (or dry-run/check passed), 2 gate refusal, 1 error.
import * as fs from "node:fs";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseYaml } from "../lib/yaml.mjs";
import { getAccount, accountReady } from "../lib/accounts.mjs";
import { publishInstagram } from "./instagram.mjs";
import { publishYouTube } from "./youtube.mjs";
import { publishLinkedIn } from "./linkedin.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOWCASE = path.join(HERE, "..");
const PLATFORMS = ["instagram", "youtube", "linkedin", "reddit", "x"];

function fail(msg, code = 1) {
  console.error(`ERROR: ${msg}`);
  process.exit(code);
}

function refuse(reason) {
  console.error(`REFUSED: ${reason}`);
  process.exit(2);
}

function parseArgs(argv) {
  const o = { dryRun: false, check: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i] ?? fail(`missing value for ${a}`);
    if (a === "--platform") o.platform = next();
    else if (a === "--file") o.file = next();
    else if (a === "--caption-file") o.captionFile = next();
    else if (a === "--scenario") o.scenario = next();
    else if (a === "--dry-run") o.dryRun = true;
    else if (a === "--check") o.check = true;
    else fail(`unknown argument: ${a}\nusage: post.mjs --platform <name> --file <clip.mp4> [--caption-file <txt>] [--dry-run] [--check]`);
  }
  if (!o.platform || !o.file) fail("usage: post.mjs --platform <name> --file <clip.mp4> [--caption-file <txt>] [--dry-run] [--check]");
  if (!PLATFORMS.includes(o.platform)) fail(`unknown platform: ${o.platform} (known: ${PLATFORMS.join(", ")})`);
  return o;
}

function probe(file) {
  const r = spawnSync("ffprobe", ["-v", "quiet", "-print_format", "json", "-show_format", file], { encoding: "utf8" });
  if (r.status !== 0) return null;
  try {
    return { duration: Number(JSON.parse(r.stdout).format?.duration ?? 0) };
  } catch {
    return null;
  }
}

function loadManifest(file) {
  const p = file.replace(/\.mp4$/i, ".manifest.json");
  if (!fs.existsSync(p)) return { manifest: null, path: p };
  try {
    return { manifest: JSON.parse(fs.readFileSync(p, "utf8")), path: p };
  } catch {
    return { manifest: null, path: p, corrupt: true };
  }
}

function loadScenario(id) {
  const p = path.join(SHOWCASE, "scenarios", `${id}.yaml`);
  if (!fs.existsSync(p)) return null;
  return parseYaml(fs.readFileSync(p, "utf8"), path.basename(p));
}

function envOrRefuse(name, platform) {
  const v = process.env[name];
  if (!v) refuse(`${platform} token is not set — set ${name} in the environment on the laptop first (never in a file in this repo).`);
  return v;
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const file = path.resolve(o.file);

  // Gate 1: the platform itself.
  if (o.platform === "x") {
    refuse("X is MANUAL ONLY — its API is paid, so no X auto-poster is built. Post by hand or with X's native scheduler.");
  }
  if (o.platform === "reddit") {
    refuse("Reddit has no auto-poster in this step — video posts go through the normal submit flow by hand. (The account itself is still pending — see showcase/accounts.yaml.)");
  }

  // Gate 2: the account must be ready AND configured.
  const account = getAccount(o.platform);
  const ready = accountReady(account);
  if (!ready.ok) refuse(ready.reason);

  // Gate 3: the file must exist and fit the platform's limits.
  if (!fs.existsSync(file)) refuse(`no such file: ${file}`);
  const sizeMb = fs.statSync(file).size / (1024 * 1024);
  const limits = account.limits ?? {};
  if (limits.max_mb && sizeMb > limits.max_mb) {
    refuse(`${file} is ${sizeMb.toFixed(1)} MB — ${account.display} allows at most ${limits.max_mb} MB.`);
  }
  const probed = probe(file);
  if (probed && limits.min_seconds && probed.duration < limits.min_seconds) {
    refuse(`${file} is ${probed.duration.toFixed(1)}s — ${account.display} needs at least ${limits.min_seconds}s.`);
  }
  if (probed && limits.max_seconds && probed.duration > limits.max_seconds) {
    refuse(`${file} is ${probed.duration.toFixed(1)}s — ${account.display} allows at most ${limits.max_seconds}s (YouTube Shorts must be 3 minutes or less).`);
  }

  // Gate 4: the render manifest must exist and be approved.
  const { manifest, path: manifestPath, corrupt } = loadManifest(file);
  if (corrupt) refuse(`${manifestPath} is not valid JSON — re-render the clip.`);
  if (!manifest) {
    refuse(`no manifest for ${file} — render it through render.mjs first, so the approval gate applies. (Expected ${manifestPath}.)`);
  }
  if (manifest.approved !== true) {
    refuse(`${file} is not approved yet — approve it in the tester app (Showcase section) first. Rendered clips are never posted without approval.`);
  }
  const scenario = manifest.scenario ? loadScenario(manifest.scenario) : null;
  if (scenario && scenario.format === "carousel") {
    refuse(`scenario ${scenario.id} is a carousel (PDF), not a video — the LinkedIn document upload is not built. Post the PDF by hand for now.`);
  }

  // Gate 5: Instagram needs the video at a public https URL.
  if (account.requires_public_url) {
    if (typeof manifest.public_url !== "string" || !/^https:\/\//.test(manifest.public_url)) {
      refuse(`Instagram fetches the video from a public https URL — set "public_url" in ${manifestPath} to the hosted file first (e.g. a public file on the Vercel site). Localhost will not work.`);
    }
  }

  // Gate 6: the token(s) must be present in the environment.
  const tokens = {};
  if (o.platform === "instagram") {
    tokens.token = envOrRefuse("IG_ACCESS_TOKEN", "Instagram");
    tokens.userId = envOrRefuse("IG_USER_ID", "Instagram");
  } else if (o.platform === "youtube") {
    tokens.clientId = envOrRefuse("YT_CLIENT_ID", "YouTube");
    tokens.clientSecret = envOrRefuse("YT_CLIENT_SECRET", "YouTube");
    tokens.refreshToken = envOrRefuse("YT_REFRESH_TOKEN", "YouTube");
  } else if (o.platform === "linkedin") {
    tokens.token = envOrRefuse("LINKEDIN_ACCESS_TOKEN", "LinkedIn");
    tokens.personUrn = envOrRefuse("LINKEDIN_PERSON_URN", "LinkedIn");
  }

  // Caption: explicit file wins, then the scenario's caption for the platform.
  let caption = "";
  if (o.captionFile) {
    caption = fs.readFileSync(path.resolve(o.captionFile), "utf8").trim();
  } else if (scenario) {
    caption = (scenario[`caption_${o.platform}`] ?? scenario.post_text ?? "").trim();
  }
  if (!caption) refuse(`no caption — pass --caption-file, or add caption_${o.platform} to the scenario.`);

  if (o.check) {
    console.log(JSON.stringify({ ok: true, platform: o.platform, file, account: account.handle }, null, 2));
    return;
  }

  const common = { file, dryRun: o.dryRun };
  let result;
  if (o.platform === "instagram") {
    result = await publishInstagram({ ...common, caption, publicUrl: manifest.public_url, ...tokens });
  } else if (o.platform === "youtube") {
    result = await publishYouTube({
      ...common,
      title: scenario?.title ?? path.basename(file),
      description: caption,
      privacy: scenario?.publish?.privacy ?? "unlisted",
      scheduleAt: scenario?.publish?.schedule_at ?? null,
      ...tokens,
    });
  } else {
    result = await publishLinkedIn({ ...common, text: caption, title: scenario?.title, ...tokens });
  }

  if (o.dryRun) {
    console.log(`DRY RUN — ${o.platform} (${account.handle}): nothing was posted.`);
    for (const s of result.steps) console.log(`  ${s}`);
    return;
  }
  console.log(`Posted to ${o.platform} (${account.handle}): ${result.url ?? result.id}`);
  manifest.posted = { ...(manifest.posted ?? {}), [o.platform]: { id: result.id, url: result.url ?? null, at: new Date().toISOString() } };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Recorded in ${manifestPath}`);
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
