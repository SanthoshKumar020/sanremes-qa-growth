// Pure helpers: parsing the backlog / loop docs and the QA script output.
// No Electron imports here, so these are unit-testable with plain node.
import * as fs from "node:fs";
import * as path from "node:path";
import type { ImproveItem, LoopStep, QACheck, ImproveRun } from "./api";

export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Pull the text after a bold label bullet, e.g. `- **Problem.** text...`. */
function fieldBlock(body: string, label: string): string {
  // Label may carry a parenthetical, e.g. `- **Status note (2026-12-03).** ...`
  const re = new RegExp(`- \\*\\*${label}( \\([^)]*\\))?\\.\\*\\*\\s*([\\s\\S]*?)(?=\\n- \\*\\*|\\n##|$)`, "i");
  const m = body.match(re);
  return m ? m[2].trim().replace(/\s+/g, " ") : "";
}

/**
 * Parse improve/improvements.md at runtime, so the list in the app always
 * matches the file on disk. Items are `### N. Title (status, ...)` headings.
 */
export function parseImprovements(md: string): ImproveItem[] {
  const items: ImproveItem[] = [];
  const heading = /^### (\d+)\.\s+(.+)$/gm;
  const matches = [...md.matchAll(heading)];
  for (let i = 0; i < matches.length; i++) {
    const id = Number(matches[i][1]);
    const headingText = matches[i][2].trim();
    const start = (matches[i].index ?? 0) + matches[i][0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? md.length) : md.length;
    const body = md.slice(start, end);

    // Trailing parenthetical holds the status, e.g. "(`in-progress`, blocked)"
    // or "(`open`)". The title is everything before it.
    let title = headingText;
    let status = "open";
    const paren = headingText.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
    if (paren) {
      title = paren[1].trim();
      status = paren[2].replace(/`/g, "").trim();
    }
    const notes: string[] = [];
    for (const label of ["Status note", "Guard note"]) {
      const v = fieldBlock(body, label);
      if (v) notes.push(`${label}: ${v}`);
    }
    items.push({
      id,
      title,
      status,
      slug: slugify(title),
      problem: fieldBlock(body, "Problem"),
      proposal: fieldBlock(body, "Proposed change"),
      acceptance: fieldBlock(body, "Acceptance criteria"),
      verification: fieldBlock(body, "Verification plan"),
      notes,
      raw: body.trim(),
    });
  }
  return items;
}

/**
 * Parse the numbered loop steps from improve/IMPROVE-LOOP.md
 * (`### 0. Guard — ...` under `## The loop`).
 */
export function parseLoopSteps(md: string): LoopStep[] {
  const loopStart = md.indexOf("## The loop");
  const loopEnd = md.indexOf("## What the loop does NOT do");
  const section = md.slice(
    loopStart === -1 ? 0 : loopStart,
    loopEnd === -1 ? md.length : loopEnd
  );
  const steps: LoopStep[] = [];
  const heading = /^### (\d+)\.\s+(.+)$/gm;
  const matches = [...section.matchAll(heading)];
  for (let i = 0; i < matches.length; i++) {
    const start = (matches[i].index ?? 0) + matches[i][0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? section.length) : section.length;
    steps.push({
      n: matches[i][1],
      title: matches[i][2].trim(),
      body: section.slice(start, end).trim().replace(/\n{3,}/g, "\n\n"),
    });
  }
  return steps;
}

/** Per-check PASS/FAIL/SKIP lines + the verdict line from a QA script's output. */
export function parseQAOutput(output: string): { checks: QACheck[]; verdict: string; logFile: string | null } {
  const checks: QACheck[] = [];
  let verdict = "";
  let logFile: string | null = null;
  for (const line of output.split("\n")) {
    const m = line.match(/^(.+?): (PASS|FAIL|SKIP)\b(.*)$/);
    if (m && !/^(Verdict|Log)/.test(m[1])) {
      const name = m[1].trim();
      if (!checks.some((c) => c.name === name)) {
        checks.push({ name, status: m[2] as QACheck["status"] });
      }
    }
    const v = line.match(/^Verdict:\s*(.+)$/);
    if (v) verdict = v[1].trim();
    const l = line.match(/^Log:\s*(.+)$/);
    if (l) logFile = l[1].trim();
  }
  return { checks, verdict, logFile };
}

/** Render one improve-loop run record as Markdown (improve/runs/<slug>-<date>.md). */
export function renderRunRecord(run: {
  item: number;
  title: string;
  date: string;
  branch: string;
  verification: string;
  notes: string;
  checklist: { step: string; done: boolean }[];
}): string {
  const lines = [
    `# Improve run — item ${run.item}: ${run.title}`,
    "",
    `- Date: ${run.date}`,
    `- Item: ${run.item}`,
    `- Branch: ${run.branch || "(not set — the loop itself is agent work; record the branch when it exists)"}`,
    `- Verification: ${run.verification || "(not recorded yet)"}`,
    "",
    "## Loop checklist",
    "",
  ];
  for (const c of run.checklist) lines.push(`- [${c.done ? "x" : " "}] ${c.step}`);
  lines.push("", "## Notes", "", run.notes || "(none)", "");
  return lines.join("\n");
}

/** Parse a run record file back into structured data (best effort). */
export function parseRunRecord(file: string, text: string): ImproveRun {
  const pick = (label: string): string => {
    const m = text.match(new RegExp(`^- ${label}:\\s*(.*)$`, "m"));
    return m ? m[1].trim() : "";
  };
  const titleMatch = text.match(/^# Improve run — item \d+: (.+)$/m);
  const itemMatch = text.match(/^# Improve run — item (\d+):/m);
  const checklist: { step: string; done: boolean }[] = [];
  for (const m of text.matchAll(/^- \[(x| )\] (.+)$/gm)) {
    checklist.push({ step: m[2].trim(), done: m[1] === "x" });
  }
  const notesMatch = text.match(/^## Notes\s*\n([\s\S]*?)\s*$/m);
  return {
    file,
    item: itemMatch ? Number(itemMatch[1]) : 0,
    title: titleMatch ? titleMatch[1].trim() : file,
    date: pick("Date"),
    branch: pick("Branch"),
    verification: pick("Verification"),
    notes: notesMatch ? notesMatch[1].trim() : "",
    checklist,
  };
}

/**
 * Convert a Windows path to the POSIX form Git Bash / MSYS2 understands.
 *
 * Why: on Windows the app spawns Git Bash with a script path like
 * `C:\Users\ELCOT\sanremes-qa-growth\qa\run-prompt-test.sh`. Node hands the
 * argv to CreateProcess as one command line; the MSYS2 runtime parses that
 * line with Unix-style backslash escapes, so `\U` becomes `U`, `\s` becomes
 * `s`, and bash receives `C:UsersELCOT...` — exit 127, file not found. A
 * POSIX path (`/c/Users/ELCOT/...`) has no backslashes, so nothing is
 * mangled. Native Windows binaries (node, ffmpeg) take Windows paths fine
 * and must NOT be fed through this — only paths handed to MSYS binaries
 * (bash, git) go through here.
 */
export function toBashPath(p: string): string {
  if (!p) return p;
  let s = p;
  // Extended-length prefix: \\?\C:\... -> C:\... then convert normally.
  if (s.startsWith("\\\\?\\")) s = s.slice(4);
  // UNC: \\server\share\... -> //server/share/... (the MSYS UNC form).
  if (s.startsWith("\\\\")) {
    return `//${s.slice(2).replace(/\\/g, "/")}`;
  }
  // Drive letter: C:\... or C:/... -> /c/...
  const drive = s.match(/^([A-Za-z]):(.*)$/);
  if (drive) {
    const rest = drive[2];
    if (rest !== "" && rest[0] !== "\\" && rest[0] !== "/") {
      // Drive-relative (C:foo) has no POSIX equivalent — refuse loudly
      // instead of silently changing where the path points.
      throw new Error(`Cannot convert drive-relative path to a bash path: ${p}`);
    }
    return `/${drive[1].toLowerCase()}${rest.replace(/\\/g, "/")}`;
  }
  // Anything else (already POSIX, or relative): just normalise separators.
  return s.replace(/\\/g, "/");
}

/**
 * The exact values runQA hands to the bash spawn: the script path and the
 * SANREMES_DIR env value, both in bash (POSIX) form. Pure, so the Windows
 * spawn shape is unit-testable without Electron: a Windows path must come
 * out POSIX, an already-POSIX path passes through unchanged. The spawn
 * `cwd` is deliberately NOT converted here — Node passes cwd to
 * CreateProcess as a native directory, and `/c/...` would fail there. The
 * scripts `cd "$(dirname "$0")"` once bash starts, so the working
 * directory inside bash is right anyway.
 */
export function qaBashSpawn(repoRoot: string, script: string, sanremesDir: string): {
  scriptPath: string;
  sanremesDir: string;
} {
  return {
    scriptPath: toBashPath(path.join(repoRoot, "qa", script)),
    sanremesDir: toBashPath(sanremesDir),
  };
}

/**
 * Resolve the bash executable to spawn on Windows (v0.1.4).
 *
 * Why: bare "bash" on PATH resolves to C:\Windows\System32\bash.exe — the
 * WSL launcher — before Git Bash on a stock Windows install, and WSL has
 * no /c/ mount (it is /mnt/c), so every QA script path fails with exit 127
 * even though the file exists (seen on the user's laptop 2026-12-05).
 * Prefer a real Git Bash by absolute path; fall back to bare "bash" when
 * none is installed, so the old behaviour (and its plain error) survives.
 * `exists`, `platform` and `env` are injectable so the tests can drive it
 * without a Windows machine. Candidates are plain strings (not path.join)
 * so the same strings are produced on any host.
 */
export function resolveBash(
  exists: (p: string) => boolean = fs.existsSync,
  platform: string = process.platform,
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (platform !== "win32") return "bash";
  const pf = env.ProgramFiles ?? "C:\\Program Files";
  const pf86 = env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)";
  const local = env.LOCALAPPDATA ?? "";
  const candidates = [
    `${pf}\\Git\\bin\\bash.exe`,
    `${pf86}\\Git\\bin\\bash.exe`,
    local ? `${local}\\Programs\\Git\\bin\\bash.exe` : "",
    "C:\\msys64\\ucrt64\\bin\\bash.exe",
    "C:\\msys64\\usr\\bin\\bash.exe",
  ].filter((c) => c.length > 0);
  for (const c of candidates) {
    if (exists(c)) return c;
  }
  return "bash";
}
