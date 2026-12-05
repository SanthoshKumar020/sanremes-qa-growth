// Unit tests for the showcase pipeline's pure parts: the YAML subset parser,
// the accounts gate, and the scenario list.
// Run: pnpm test  (builds first, then node --test on this file + win-path).
// No Electron, no network, no posting: the post gates themselves are covered
// by showcase/test/post-gates.sh, which runs post.mjs end to end.
import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { parseYaml } from "../../showcase/lib/yaml.mjs";
import { loadAccounts, accountReady } from "../../showcase/lib/accounts.mjs";
import { listScenarios } from "../../showcase/lib/scenarios.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

test("yaml parser handles the shapes showcase files use", () => {
  const doc = parseYaml(`a: 1
b: true
c: "quoted: with colon"
d: 'single'
e: null
list:
  - one
  - two
nested:
  x: 1
  y:
    - name: a
      n: 1
    - name: b
      n: 2
block: |-
  line one
  line two
empty: []
`);
  assert.equal(doc.a, 1);
  assert.equal(doc.b, true);
  assert.equal(doc.c, "quoted: with colon");
  assert.equal(doc.d, "single");
  assert.equal(doc.e, null);
  assert.deepEqual(doc.list, ["one", "two"]);
  assert.equal(doc.nested.y[1].n, 2);
  assert.equal(doc.block, "line one\nline two");
  assert.deepEqual(doc.empty, []);
});

test("yaml parser refuses flow collections and tabs", () => {
  assert.throws(() => parseYaml("a: [1, 2]\n"), /flow collections/);
  assert.throws(() => parseYaml("a:\n\tb: 1\n"), /tabs are not allowed/);
});

test("accounts.yaml parses: all five accounts, none ready", () => {
  const accounts = loadAccounts();
  assert.equal(accounts.length, 5);
  const byPlatform = Object.fromEntries(accounts.map((a) => [a.platform, a]));
  assert.equal(byPlatform.instagram.handle, "@sanremes.app");
  assert.equal(byPlatform.instagram.status, "existing");
  assert.equal(byPlatform.instagram.configured, false);
  assert.equal(byPlatform.linkedin.handle, "santhoshkumar-karthikeyan");
  assert.equal(byPlatform.x.manual_only, true);
  for (const a of accounts) {
    assert.equal(accountReady(a).ok, false, `${a.platform} must not be ready`);
  }
});

test("accountReady gate: only ready + configured passes", () => {
  assert.equal(accountReady(null).ok, false);
  assert.equal(accountReady({ platform: "x", manual_only: true }).ok, false);
  assert.equal(accountReady({ platform: "instagram", status: "pending", configured: false }).ok, false);
  assert.equal(accountReady({ platform: "instagram", status: "ready", configured: false }).ok, false);
  assert.equal(accountReady({ platform: "instagram", status: "ready", configured: true }).ok, true);
});

test("scenarios list: the two shipped scenarios", () => {
  const scenarios = listScenarios();
  assert.equal(scenarios.length, 2);
  const resume = scenarios.find((s) => s.id === "resume-bot");
  assert.ok(resume);
  assert.equal(resume.format, "video");
  assert.deepEqual(resume.channels, ["youtube", "instagram"]);
  assert.equal(resume.queue, "q-009");
  const carousel = scenarios.find((s) => s.id === "placement-bots-carousel");
  assert.ok(carousel);
  assert.equal(carousel.format, "carousel");
  assert.deepEqual(carousel.channels, ["linkedin"]);
});

test("scenario files parse fully, including captions and narration", () => {
  const raw = fs.readFileSync(path.join(REPO, "showcase", "scenarios", "resume-bot.yaml"), "utf8");
  const s = parseYaml(raw, "resume-bot.yaml");
  assert.equal(s.captions.length, 5);
  assert.equal(s.captions[0].text, "This resume took 60 seconds.");
  assert.match(s.narration, /This resume took 60 seconds/);
  assert.match(s.caption_youtube, /sanremes-website\.vercel\.app/);
  assert.match(s.caption_instagram, /sanremes-website\.vercel\.app/);
  // No direct .exe download link anywhere in a scenario (the "never the
  // .exe" comment in the header is the rule itself, not a link).
  assert.doesNotMatch(raw, /github\.com\/\S*\.exe|releases\/download/);
});

test("no CapCut anywhere in showcase/", () => {
  const walk = (dir) => {
    const out = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) out.push(...walk(p));
      else if (/\.(mjs|md|yaml|sh|json)$/.test(e.name)) out.push(p);
    }
    return out;
  };
  for (const f of walk(path.join(REPO, "showcase"))) {
    const text = fs.readFileSync(f, "utf8").toLowerCase();
    // "CapCut" may only appear in a "do not use" context (the mention in
    // the README's "Deliberately left out" section counts).
    for (const m of text.matchAll(/capcut/g)) {
      const around = text.slice(Math.max(0, m.index - 200), m.index + 80);
      assert.match(around, /do not|never|no capcut|not use|left out|deliberately|refus/i, `${f}: CapCut mentioned without a prohibition: ${around}`);
    }
  }
});
