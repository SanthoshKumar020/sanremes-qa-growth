// Scenario list — reads showcase/scenarios/*.yaml and prints the summary
// the tester app shows (id, title, queue item, channels, format, hook).
// Full scenario text stays in the YAML; the app never needs to parse it.
// CLI: `node showcase/lib/scenarios.mjs [--json]`
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { parseYaml } from "./yaml.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SCENARIOS_DIR = path.join(HERE, "..", "scenarios");

export function listScenarios(dir = SCENARIOS_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".yaml"))
    .sort()
    .map((f) => {
      const s = parseYaml(fs.readFileSync(path.join(dir, f), "utf8"), f);
      if (!s.id || !s.title) throw new Error(`${f}: scenario needs "id" and "title"`);
      return {
        id: s.id,
        title: s.title,
        queue: s.queue ?? null,
        channels: Array.isArray(s.channels) ? s.channels : [],
        format: s.format ?? "video",
        duration_target_seconds: s.duration_target_seconds ?? null,
        hook: s.hook ?? "",
      };
    });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const rows = listScenarios();
    if (process.argv.includes("--json")) console.log(JSON.stringify(rows, null, 2));
    else for (const r of rows) console.log(`${r.id} [${r.format}] ${r.title} (${r.channels.join(", ")})`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
