// Accounts loader — reads showcase/accounts.yaml and answers one question:
// "is this platform ready to post from?" The answer is yes only when the
// account is BOTH status: ready AND configured: true. Everything else
// (pending, not-created, existing-but-unconfigured, manual_only) refuses.
// Used by showcase/post/post.mjs, the desktop app (via --json), and tests.
// No tokens are read here — token presence is checked by the post step,
// which reads them from environment variables only.
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { parseYaml } from "./yaml.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
// Tests point at a scratch copy via SHOWCASE_ACCOUNTS_FILE; production
// always uses the committed accounts.yaml next to this file.
export const ACCOUNTS_PATH = process.env.SHOWCASE_ACCOUNTS_FILE
  ? path.resolve(process.env.SHOWCASE_ACCOUNTS_FILE)
  : path.join(HERE, "..", "accounts.yaml");

export function loadAccounts(file = ACCOUNTS_PATH) {
  const raw = fs.readFileSync(file, "utf8");
  const doc = parseYaml(raw, path.basename(file));
  if (!doc || !Array.isArray(doc.accounts)) {
    throw new Error(`${file}: expected a top-level "accounts:" list`);
  }
  for (const a of doc.accounts) {
    if (typeof a.platform !== "string" || !a.platform) {
      throw new Error(`${file}: every account needs a "platform"`);
    }
    if (typeof a.handle !== "string" || !a.handle) {
      throw new Error(`${file}: account ${a.platform} needs a "handle"`);
    }
  }
  return doc.accounts;
}

export function getAccount(platform, accounts = loadAccounts()) {
  return accounts.find((a) => a.platform === platform) ?? null;
}

/** The single gate. Returns { ok, reason } — reason is plain language. */
export function accountReady(account) {
  if (!account) return { ok: false, reason: "no such platform in showcase/accounts.yaml" };
  if (account.manual_only) {
    return {
      ok: false,
      reason: `${account.platform} is MANUAL ONLY — no auto-poster is built for it. Post by hand.`,
    };
  }
  if (account.status !== "ready") {
    return {
      ok: false,
      reason: `${account.display ?? account.platform} (${account.handle}) is ${account.status} — ${account.note ?? "not ready yet"}`,
    };
  }
  if (account.configured !== true) {
    return {
      ok: false,
      reason: `${account.display ?? account.platform} (${account.handle}) is not configured — no token is stored on this laptop yet.`,
    };
  }
  return { ok: true, reason: "" };
}

/** CLI: `node showcase/lib/accounts.mjs [--json] [--platform <name>]` */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const pi = args.indexOf("--platform");
  const only = pi === -1 ? null : args[pi + 1];
  try {
    const accounts = loadAccounts();
    const rows = accounts.map((a) => ({ ...a, ready: accountReady(a) }));
    const out = only ? (rows.find((r) => r.platform === only) ?? null) : rows;
    if (!out) {
      console.error(`no platform "${only}" in showcase/accounts.yaml`);
      process.exit(2);
    }
    if (json) console.log(JSON.stringify(out, null, 2));
    else {
      for (const r of Array.isArray(out) ? out : [out]) {
        console.log(`${r.platform} ${r.handle}: ${r.ready.ok ? "READY" : `NOT READY — ${r.ready.reason}`}`);
      }
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
