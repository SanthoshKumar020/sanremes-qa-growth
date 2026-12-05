// SanRemes QA + Growth — desktop shell (main process).
// A shell around the existing qa/ scripts, marketing/queue.json and
// improve/ backlog. It runs scripts, streams their output, and tracks state.
// It never posts anything and never implements features itself.
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { spawn, execFile, execFileSync, type ChildProcess } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { parseImprovements, parseLoopSteps, parseQAOutput, parseRunRecord, qaBashSpawn, renderRunRecord, resolveBash, toBashPath } from "./lib";
import type {
  AppState, DepCheck, ImproveItem, ImproveRun, LoopStep, QAResult, QueueCheckResult,
  QueuePost, Settings, ShowcaseAccount, ShowcaseClip, ShowcaseScenario, ShowcaseState,
} from "./api";

// Headless smoke tests point userData at a scratch folder so a fresh
// first run (no settings.json) can be simulated without touching the
// developer's real settings. Must run before app.whenReady().
if (process.env.QA_GROWTH_USER_DATA) {
  app.setPath("userData", process.env.QA_GROWTH_USER_DATA);
}
const isWin = process.platform === "win32";
const isLinux = process.platform === "linux";
const DEFAULT_SANREMES_DIR = path.join(
  process.env.HOME ?? process.env.USERPROFILE ?? "~",
  "workspace",
  "sanremes-v0137"
);

// ---------------------------------------------------------------------------
// Settings + repo discovery
// ---------------------------------------------------------------------------

function settingsPath(): string {
  return path.join(app.getPath("userData"), "settings.json");
}

function loadSettings(): Settings {
  try {
    return JSON.parse(fs.readFileSync(settingsPath(), "utf8")) as Settings;
  } catch {
    return {};
  }
}

function saveSettingsFile(s: Settings): void {
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify(s, null, 2) + "\n");
}

function hasRepoLayout(dir: string): boolean {
  return (
    fs.existsSync(path.join(dir, "qa", "run-all.sh")) &&
    fs.existsSync(path.join(dir, "marketing", "queue.json")) &&
    fs.existsSync(path.join(dir, "improve", "improvements.md"))
  );
}

/** Find the qa-growth repo checkout. Env override wins, then walk up from the
 *  app path, then the usual laptop checkout locations. Null = not found. */
function findRepoRoot(settings: Settings): string | null {
  const candidates: string[] = [];
  if (process.env.QA_GROWTH_ROOT) candidates.push(process.env.QA_GROWTH_ROOT);
  if (settings.repoRoot) candidates.push(settings.repoRoot);
  let cur = app.getAppPath();
  for (let i = 0; i < 6; i++) {
    candidates.push(cur);
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  const home = process.env.HOME ?? process.env.USERPROFILE ?? "";
  if (home) {
    candidates.push(path.join(home, "workspace", "sanremes-qa-growth"));
    candidates.push(path.join(home, "sanremes-qa-growth"));
  }
  candidates.push(process.cwd());
  for (const c of candidates) {
    if (c && hasRepoLayout(c)) return path.resolve(c);
  }
  return null;
}

function commandExists(cmd: string): boolean {
  const probe = isWin ? `where ${cmd}` : `command -v ${cmd}`;
  try {
    execFileSync(isWin ? "cmd.exe" : "/bin/sh", isWin ? ["/c", probe] : ["-c", probe], {
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

// Injectable dialog wrapper: the real dialog in production, stubbed by the
// headless smoke test so the folder pickers can be driven end to end.
const dialogImpl = {
  showOpenDialog: (opts: Electron.OpenDialogOptions) => dialog.showOpenDialog(mainWindow!, opts),
  showMessageBox: (opts: Electron.MessageBoxOptions) => dialog.showMessageBox(mainWindow!, opts),
};

const CLONE_URL =
  process.env.QA_GROWTH_CLONE_URL ?? "https://github.com/SanthoshKumar020/sanremes-qa-growth";

function defaultCloneParent(): string {
  return process.env.HOME ?? process.env.USERPROFILE ?? "";
}

/** Plain-language dependency checks (git, bash, pnpm, node, ffmpeg; Xvfb on Linux).
 *  Shown at boot so a missing tool is a visible fact with an install hint,
 *  not a mysterious failure when a run button is pressed. */
function checkDeps(): DepCheck[] {
  const git = commandExists("git");
  // v0.1.4: resolve Git Bash by absolute path — bare "bash" on PATH is
  // WSL's launcher on stock Windows, which cannot see /c/ paths.
  const bashExe = resolveBash();
  const bash = bashExe !== "bash" || commandExists("bash");
  const pnpm = commandExists("pnpm");
  const node = commandExists("node");
  const ffmpeg = commandExists("ffmpeg");
  const deps: DepCheck[] = [
    {
      name: "git", ok: git,
      detail: git ? "found on PATH" : "not on PATH",
      installHint: isWin ? "winget install Git.Git" : "install git",
      unlocks: "Clone the repo in-app",
    },
    {
      name: "bash", ok: bash,
      detail: bash ? (bashExe === "bash" ? "found on PATH" : `found: ${bashExe}`) : "not on PATH",
      installHint: isWin ? "install Git for Windows (Git Bash) — winget install Git.Git" : "install bash",
      unlocks: "Run full QA / Run prompt test",
    },
    {
      name: "pnpm", ok: pnpm,
      detail: pnpm ? "found on PATH" : "not on PATH",
      installHint: isWin ? "winget install pnpm" : "install pnpm",
      unlocks: "Run full QA / Run prompt test (the scripts run pnpm test:e2e)",
    },
    {
      name: "node", ok: node,
      detail: node ? "found on PATH" : "not on PATH",
      installHint: isWin ? "winget install OpenJS.NodeJS.LTS" : "install Node.js 20+",
      unlocks: "Marketing queue check",
    },
    {
      name: "ffmpeg", ok: ffmpeg,
      detail: ffmpeg ? "found on PATH" : "not on PATH",
      installHint: isWin ? "winget install ffmpeg" : "install ffmpeg",
      unlocks: "Record test run (screen capture)",
    },
    {
      name: "obsws-cli", ok: commandExists("obsws-cli"),
      detail: commandExists("obsws-cli") ? "found on PATH" : "not on PATH",
      installHint: isWin ? "pip install obsws-cli (OBS WebSocket must be enabled in OBS: Tools → WebSocket Server Settings)" : "pip install obsws-cli",
      unlocks: "Showcase record (OBS start/stop from the app)",
    },
    {
      name: "faster-whisper", ok: commandExists("faster-whisper"),
      detail: commandExists("faster-whisper") ? "found on PATH" : "not on PATH",
      installHint: "pip install faster-whisper (small.en model; never large-v3 on this laptop)",
      unlocks: "Showcase auto-captions (falls back to scenario lines when missing)",
    },
    {
      name: "piper", ok: commandExists("piper"),
      detail: commandExists("piper") ? "found on PATH" : "not on PATH",
      installHint: "install Piper TTS (optional — clips render without narration when missing)",
      unlocks: "Showcase narration voiceover",
    },
  ];
  if (isLinux) {
    const xvfb = commandExists("Xvfb");
    deps.push({
      name: "Xvfb", ok: xvfb,
      detail: xvfb ? "found on PATH" : "not installed",
      installHint: "apt install xvfb",
      unlocks: "Record test run on Linux (capture display)",
    });
  }
  return deps;
}

/** A folder counts as a SanRemes checkout when it has the app entry point. */
function looksLikeSanremesCheckout(dir: string): boolean {
  return (
    fs.existsSync(path.join(dir, "package.json")) &&
    (fs.existsSync(path.join(dir, "server", "index.ts")) ||
      fs.existsSync(path.join(dir, "server", "index.js")))
  );
}

// ---------------------------------------------------------------------------
// State readers (queue, results log, improvements, runs, recordings)
// ---------------------------------------------------------------------------

function readQueue(repoRoot: string): QueuePost[] {
  const q = JSON.parse(fs.readFileSync(path.join(repoRoot, "marketing", "queue.json"), "utf8")) as {
    posts?: QueuePost[];
  };
  return Array.isArray(q.posts) ? q.posts : [];
}

function writeQueue(repoRoot: string, posts: QueuePost[]): void {
  const p = path.join(repoRoot, "marketing", "queue.json");
  const current = JSON.parse(fs.readFileSync(p, "utf8")) as Record<string, unknown>;
  current.posts = posts;
  const tmp = `${p}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(current, null, 2) + "\n");
  fs.renameSync(tmp, p);
}

function runQueueCheck(repoRoot: string): Promise<QueueCheckResult> {
  if (!commandExists("node")) {
    return Promise.resolve({
      pass: false,
      output: "node is not on PATH — install Node.js 20+ to run the queue check (Windows: winget install OpenJS.NodeJS.LTS).",
    });
  }
  return new Promise((resolve) => {
    // The system node, NOT process.execPath: inside Electron that is the
    // Electron binary, which cannot run a .mjs script.
    const child = execFile(
      "node",
      [path.join(repoRoot, "marketing", "queue-check.mjs")],
      { cwd: repoRoot },
      (err, stdout, stderr) => {
        const output = `${stdout}${stderr}`.trim();
        resolve({ pass: !err, output: output || "(no output)" });
      }
    );
    void child;
  });
}

function readResultsLog(repoRoot: string): string {
  try {
    return fs.readFileSync(path.join(repoRoot, "marketing", "results-log.md"), "utf8");
  } catch {
    return "(results-log.md not found)";
  }
}

function readImprovements(repoRoot: string): ImproveItem[] {
  try {
    return parseImprovements(fs.readFileSync(path.join(repoRoot, "improve", "improvements.md"), "utf8"));
  } catch {
    return [];
  }
}

function readLoopSteps(repoRoot: string): LoopStep[] {
  try {
    return parseLoopSteps(fs.readFileSync(path.join(repoRoot, "improve", "IMPROVE-LOOP.md"), "utf8"));
  } catch {
    return [];
  }
}

function readRuns(repoRoot: string): ImproveRun[] {
  const dir = path.join(repoRoot, "improve", "runs");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => {
      try {
        return parseRunRecord(f, fs.readFileSync(path.join(dir, f), "utf8"));
      } catch {
        return null;
      }
    })
    .filter((r): r is ImproveRun => r !== null);
}

function listRecordings(repoRoot: string): string[] {
  const dir = path.join(repoRoot, "marketing", "raw");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(mp4|mkv|mov|webm)$/i.test(f))
    .sort()
    .map((f) => path.join(dir, f));
}

function recordSupported(): string | null {
  if (!commandExists("ffmpeg")) return "ffmpeg is not on PATH (laptop: winget install ffmpeg; Linux: install ffmpeg).";
  if (isWin) return null; // ffmpeg gdigrab
  if (isLinux) {
    if (!commandExists("Xvfb")) return "Xvfb is not installed — the Linux capture path needs it (apt install xvfb).";
    return null; // x11grab of the Xvfb display the run uses
  }
  return `Screen recording is not supported on ${process.platform} — Windows (gdigrab) or Linux under Xvfb only.`;
}

// ---------------------------------------------------------------------------
// Showcase (record -> render -> approve -> post)
// The CLIs live in showcase/ (plain node .mjs + bash). The app triggers
// them and shows their state; it never posts anything on its own. Posting
// is a separate explicit action, gated on approval + a configured account
// inside showcase/post/post.mjs — the app only surfaces that gate.
// ---------------------------------------------------------------------------

/** Run a system node script and capture stdout. The showcase CLIs are plain
 *  node .mjs files; the system node runs them (Electron's own node cannot). */
function runNodeScript(script: string, args: string[], cwd: string): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    if (!commandExists("node")) {
      resolve({ code: null, stdout: "", stderr: "node is not on PATH." });
      return;
    }
    const child = execFile("node", [script, ...args], { cwd }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === "number" ? err.code : 1) : 0, stdout: String(stdout), stderr: String(stderr) });
    });
    void child;
  });
}

/** Run a showcase bash script (record.sh) through the same bash the QA
 *  scripts use — on Windows that is Git Bash, so paths go in POSIX form. */
function runShowcaseBash(repoRoot: string, script: string, args: string[]): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const bashExe = resolveBash();
    if (bashExe === "bash" && !commandExists("bash")) {
      resolve({ code: null, stdout: "", stderr: "bash is not on PATH — install Git for Windows (Git Bash)." });
      return;
    }
    const child = spawn(bashExe, [toBashPath(path.join(repoRoot, "showcase", script)), ...args], {
      cwd: path.join(repoRoot, "showcase"),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d: Buffer) => { stdout += d.toString(); });
    child.stderr?.on("data", (d: Buffer) => { stderr += d.toString(); });
    child.once("error", () => resolve({ code: null, stdout, stderr: stderr || "bash spawn failed." }));
    child.once("close", (code) => resolve({ code, stdout, stderr }));
  });
}

function showcaseDir(repoRoot: string): string {
  return path.join(repoRoot, "showcase");
}

function readShowcaseClips(repoRoot: string): ShowcaseClip[] {
  const outDir = path.join(showcaseDir(repoRoot), "out");
  if (!fs.existsSync(outDir)) return [];
  return fs.readdirSync(outDir)
    .filter((f) => f.endsWith(".manifest.json"))
    .sort()
    .map((f) => {
      try {
        const m = JSON.parse(fs.readFileSync(path.join(outDir, f), "utf8")) as Record<string, unknown>;
        return {
          file: String(m.output ?? ""),
          scenario: String(m.scenario ?? ""),
          title: String(m.title ?? f),
          width: Number(m.width ?? 0),
          height: Number(m.height ?? 0),
          duration_seconds: Number(m.duration_seconds ?? 0),
          approved: m.approved === true,
          posted: (m.posted ?? {}) as ShowcaseClip["posted"],
          manifestFile: path.join(outDir, f),
        };
      } catch {
        return null;
      }
    })
    .filter((c): c is ShowcaseClip => c !== null && !!c.file);
}

async function readShowcaseState(repoRoot: string): Promise<ShowcaseState> {
  const dir = showcaseDir(repoRoot);
  if (!fs.existsSync(dir) || !commandExists("node")) {
    return {
      available: false,
      unavailableReason: !fs.existsSync(dir)
        ? "showcase/ is missing from this checkout — pull the latest repo."
        : "node is not on PATH — the showcase CLIs are node scripts.",
      scenarios: [], accounts: [], clips: [],
      record: null, recordError: null,
    };
  }
  const [scen, accts] = await Promise.all([
    runNodeScript(path.join(dir, "lib", "scenarios.mjs"), ["--json"], dir),
    runNodeScript(path.join(dir, "lib", "accounts.mjs"), ["--json"], dir),
  ]);
  let scenarios: ShowcaseScenario[] = [];
  let accounts: ShowcaseAccount[] = [];
  try { scenarios = JSON.parse(scen.stdout) as ShowcaseScenario[]; } catch { scenarios = []; }
  try {
    accounts = (JSON.parse(accts.stdout) as Array<Record<string, unknown>>).map((a) => ({
      platform: String(a.platform ?? ""),
      handle: String(a.handle ?? ""),
      display: String(a.display ?? a.platform ?? ""),
      status: String(a.status ?? ""),
      configured: a.configured === true,
      ready: (a.ready as { ok?: boolean })?.ok === true,
      readyReason: (a.ready as { reason?: string })?.reason ?? "",
    }));
  } catch { accounts = []; }
  const rec = await runShowcaseBash(repoRoot, "record/record.sh", ["status"]);
  let record: ShowcaseState["record"] = null;
  let recordError: string | null = null;
  if (rec.code === 0) {
    try { record = JSON.parse(rec.stdout) as ShowcaseState["record"]; } catch { record = null; }
  } else {
    recordError = (rec.stderr || rec.stdout || "record.sh status failed").trim().split("\n")[0] ?? null;
  }
  return { available: true, unavailableReason: null, scenarios, accounts, clips: readShowcaseClips(repoRoot), record, recordError };
}

async function showcaseRenderClip(repoRoot: string, scenario: string, input: string): Promise<{ ok: boolean; output: string }> {
  const dir = showcaseDir(repoRoot);
  const res = await runNodeScript(
    path.join(dir, "render", "render.mjs"),
    ["--scenario", scenario, "--input", input, "--out", path.join(dir, "out")],
    dir
  );
  return { ok: res.code === 0, output: `${res.stdout}${res.stderr}`.trim() || "(no output)" };
}

async function showcasePostClip(repoRoot: string, platform: string, file: string): Promise<{ ok: boolean; output: string }> {
  const dir = showcaseDir(repoRoot);
  const res = await runNodeScript(
    path.join(dir, "post", "post.mjs"),
    ["--platform", platform, "--file", file],
    dir
  );
  return { ok: res.code === 0, output: `${res.stdout}${res.stderr}`.trim() || "(no output)" };
}

async function showcasePostCheckClip(repoRoot: string, platform: string, file: string): Promise<{ ok: boolean; reason: string }> {
  const dir = showcaseDir(repoRoot);
  const res = await runNodeScript(
    path.join(dir, "post", "post.mjs"),
    ["--platform", platform, "--file", file, "--check"],
    dir
  );
  if (res.code === 0) return { ok: true, reason: "" };
  const reason = `${res.stdout}${res.stderr}`.trim().replace(/^REFUSED: /, "").split("\n")[0] || "post check failed";
  return { ok: false, reason };
}

function showcaseApproveClip(repoRoot: string, manifestFile: string): ShowcaseClip[] {
  const m = JSON.parse(fs.readFileSync(manifestFile, "utf8")) as Record<string, unknown>;
  m.approved = true;
  const tmp = `${manifestFile}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(m, null, 2) + "\n");
  fs.renameSync(tmp, manifestFile);
  return readShowcaseClips(repoRoot);
}

async function getState(): Promise<AppState> {
  const settings = loadSettings();
  const repoRoot = findRepoRoot(settings);
  if (!repoRoot) {
    throw new Error(
      "sanremes-qa-growth repo not found. Clone it (or set QA_GROWTH_ROOT), or use Settings → Choose repo folder."
    );
  }
  // A corrupt queue.json must not kill the whole dashboard — the queue
  // section shows the error instead and everything else still loads.
  let queue: QueuePost[] = [];
  let queueError: string | null = null;
  try {
    queue = readQueue(repoRoot);
  } catch (e) {
    queueError = `Could not read marketing/queue.json: ${e instanceof Error ? e.message : String(e)}`;
  }
  return {
    repoRoot,
    sanremesDir: settings.sanremesDir ?? process.env.SANREMES_DIR ?? DEFAULT_SANREMES_DIR,
    platform: process.platform,
    ffmpeg: commandExists("ffmpeg"),
    xvfb: commandExists("Xvfb"),
    recordSupported: recordSupported(),
    deps: checkDeps(),
    queue,
    queueError,
    queueCheck: await runQueueCheck(repoRoot),
    resultsLog: readResultsLog(repoRoot),
    improvements: readImprovements(repoRoot),
    loopSteps: readLoopSteps(repoRoot),
    runs: readRuns(repoRoot),
    recordings: listRecordings(repoRoot),
    showcase: await readShowcaseState(repoRoot),
  };
}

// ---------------------------------------------------------------------------
// Screen recording (QA -> marketing proof footage)
// ---------------------------------------------------------------------------

class Recorder {
  private ffmpeg: ChildProcess | null = null;
  private xvfb: ChildProcess | null = null;
  private display = "";

  get activeDisplay(): string {
    return this.display;
  }

  /** Start capture. Throws with a plain-language reason when not possible. */
  async start(outFile: string): Promise<void> {
    const why = recordSupported();
    if (why) throw new Error(why);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });

    if (isWin) {
      this.ffmpeg = spawn("ffmpeg", [
        "-f", "gdigrab", "-framerate", "30", "-i", "desktop",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", outFile,
      ], { stdio: ["pipe", "ignore", "ignore"] });
    } else {
      // Linux dev path: run the QA under a fixed Xvfb display and x11grab it.
      this.display = await this.startXvfb();
      this.ffmpeg = spawn("ffmpeg", [
        "-f", "x11grab", "-video_size", "1280x800", "-framerate", "30",
        "-i", this.display, "-c:v", "libx264", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", outFile,
      ], { stdio: ["pipe", "ignore", "ignore"] });
    }
    // Give ffmpeg a moment to fail fast (bad device, display busy) and say so.
    await new Promise((r) => setTimeout(r, 800));
    if (this.ffmpeg.exitCode !== null) {
      const code = this.ffmpeg.exitCode;
      this.stopXvfb();
      throw new Error(`ffmpeg exited immediately (code ${code}) — is a display available?`);
    }
  }

  private startXvfb(): Promise<string> {
    return new Promise((resolve, reject) => {
      // :77..:81 — high enough not to collide with xvfb-run -a displays.
      const tryDisplay = (n: number): void => {
        if (n > 81) {
          reject(new Error("No free X display (:77–:81 all busy) for the recording Xvfb."));
          return;
        }
        const display = `:${n}`;
        if (fs.existsSync(`/tmp/.X${n}-lock`)) {
          tryDisplay(n + 1);
          return;
        }
        const proc = spawn("Xvfb", [display, "-screen", "0", "1280x800x24"], {
          stdio: "ignore",
        });
        const deadline = Date.now() + 5000;
        const tick = (): void => {
          if (fs.existsSync(`/tmp/.X${n}-lock`)) {
            this.xvfb = proc;
            resolve(display);
          } else if (proc.exitCode !== null) {
            tryDisplay(n + 1);
          } else if (Date.now() > deadline) {
            proc.kill();
            tryDisplay(n + 1);
          } else {
            setTimeout(tick, 150);
          }
        };
        tick();
      };
      tryDisplay(77);
    });
  }

  private stopXvfb(): void {
    if (this.xvfb) {
      try {
        this.xvfb.kill("SIGTERM");
      } catch {
        /* already gone */
      }
      this.xvfb = null;
    }
  }

  /** Stop capture cleanly ('q' so ffmpeg writes a valid mp4 trailer). */
  async stop(): Promise<void> {
    if (this.ffmpeg) {
      const proc = this.ffmpeg;
      this.ffmpeg = null;
      await new Promise<void>((resolve) => {
        const done = (): void => resolve();
        proc.once("exit", done);
        try {
          proc.stdin?.write("q");
        } catch {
          proc.kill("SIGINT");
        }
        setTimeout(() => {
          if (proc.exitCode === null) proc.kill("SIGKILL");
          done();
        }, 8000);
      });
    }
    this.stopXvfb();
    this.display = "";
  }
}

// ---------------------------------------------------------------------------
// QA runs
// ---------------------------------------------------------------------------

let currentRun: { child: ChildProcess; recorder: Recorder | null; runId: string } | null = null;
let runCounter = 0;
let mainWindow: BrowserWindow | null = null;

function stamp(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function runQA(
  kind: "full" | "prompt",
  record: boolean,
  settings: Settings,
  repoRoot: string
): Promise<QAResult> {
  const runId = `run-${++runCounter}`;
  const script = kind === "full" ? "run-all.sh" : "run-prompt-test.sh";
  const sanremesDir = settings.sanremesDir ?? process.env.SANREMES_DIR ?? DEFAULT_SANREMES_DIR;
  // Windows paths must reach bash in POSIX form (see toBashPath in lib.ts):
  // Git Bash's MSYS2 runtime strips backslashes from the argv it receives,
  // so C:\... arrives as C:... and the script is not found (exit 127).
  const bashSpawn = qaBashSpawn(repoRoot, script, sanremesDir);
  const scriptPath = bashSpawn.scriptPath;

  // v0.1.4: resolve Git Bash by absolute path — bare "bash" on PATH is
  // WSL's launcher on stock Windows, which cannot see /c/ paths (exit 127).
  const bashExe = resolveBash();
  if (bashExe === "bash" && !commandExists("bash")) {
    // The QA scripts are bash; without it the run cannot start at all.
    // Say so plainly instead of a spawn error.
    const why = isWin
      ? "bash is not on PATH — install Git for Windows (Git Bash): winget install Git.Git — then restart the app."
      : "bash is not on PATH — install bash, then restart the app.";
    return {
      kind, runId, code: null, status: "error", checks: [],
      verdict: `Cannot run: ${why}`,
      output: `Cannot run ${script}: ${why}\n`,
      logFile: null, recording: null, recordingError: null,
    };
  }

  if (!commandExists("pnpm")) {
    // Both scripts run pnpm (test:e2e / exec playwright / bench); without
    // it they fail inside bash with a cryptic exit 127. Say so plainly.
    const why = isWin
      ? "pnpm is not on PATH — install it: winget install pnpm — then restart the app."
      : "pnpm is not on PATH — install pnpm, then restart the app.";
    return {
      kind, runId, code: null, status: "error", checks: [],
      verdict: `Cannot run: ${why}`,
      output: `Cannot run ${script}: ${why}\n`,
      logFile: null, recording: null, recordingError: null,
    };
  }

  let recording: string | null = null;
  let recordingError: string | null = null;
  let recorder: Recorder | null = null;
  let display = "";

  if (record) {
    const testName = kind === "full" ? "qa-run" : "prompt-test";
    recording = path.join(repoRoot, "marketing", "raw", `${stamp()}-${testName}.mp4`);
    recorder = new Recorder();
    try {
      await recorder.start(recording);
      display = recorder.activeDisplay;
    } catch (e) {
      // Refuse the run: a recording the user asked for must not silently
      // become "no recording". They can toggle recording off and re-run.
      recordingError = e instanceof Error ? e.message : String(e);
      return {
        kind, runId, code: null, status: "error", checks: [],
        verdict: `Recording unavailable — ${recordingError} Turn recording off to run without it.`,
        output: `Recording unavailable: ${recordingError}\nThe run was not started. Turn recording off to run without it.\n`,
        logFile: null, recording: null, recordingError,
      };
    }
  }

  const output: string[] = [];
  const emit = (text: string): void => {
    output.push(text);
    mainWindow?.webContents.send("qa:output", { runId, text });
  };

  const env: Record<string, string | undefined> = { ...process.env, SANREMES_DIR: bashSpawn.sanremesDir };
  if (display) env.DISPLAY = display;
  // The qa scripts are bash; on the Windows laptop that is Git Bash by
  // absolute path (see resolveBash in lib.ts — bare "bash" is WSL there).
  // The script path is a single argv in POSIX form (see qaBashSpawn above);
  // no shell-string interpolation, so nothing re-mangles it. cwd stays a
  // Windows path on purpose: Node passes it to CreateProcess as a native
  // directory, and /c/... would fail there. The scripts cd into the script
  // dir once bash starts, so the working directory inside bash is right.
  const child = spawn(bashExe, [scriptPath], {
    cwd: path.join(repoRoot, "qa"),
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  currentRun = { child, recorder, runId };
  emit(`$ ${script}  (SanRemes checkout: ${sanremesDir})\n`);
  if (recording) emit(`Recording to ${recording}\n`);
  child.stdout?.on("data", (d: Buffer) => emit(d.toString()));
  child.stderr?.on("data", (d: Buffer) => emit(d.toString()));

  const code: number | null = await new Promise((resolve) => {
    child.once("close", resolve);
    child.once("error", () => resolve(null));
  });
  currentRun = null;
  if (recorder) await recorder.stop();

  const fullOutput = output.join("");
  const { checks, verdict, logFile } = parseQAOutput(fullOutput);

  let status: QAResult["status"];
  let finalVerdict = verdict;
  if (kind === "prompt" && code === 3) {
    // Honest "not available here" — never a pass, never a fail.
    status = "not-available";
    finalVerdict =
      "NOT AVAILABLE HERE — e2e/prompt.spec.ts is not in this checkout (exit 3). " +
      "The prompt-send test lives on SanRemes branch qa/prompt-send-test.";
  } else if (code === 0) {
    status = "pass";
  } else if (code === null) {
    status = "error";
    finalVerdict = finalVerdict || "The script could not be started (spawn error).";
  } else {
    status = "fail";
  }
  if (!finalVerdict) {
    finalVerdict =
      status === "pass" ? "ALL PASS" : `Finished with exit code ${code ?? "?"}.`;
  }

  const result: QAResult = {
    kind, runId, code, status, checks, verdict: finalVerdict,
    output: fullOutput, logFile, recording, recordingError,
  };
  mainWindow?.webContents.send("qa:done", result);
  return result;
}

// ---------------------------------------------------------------------------
// Window + IPC
// ---------------------------------------------------------------------------

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: "SanRemes QA + Growth",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  void mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function stateOrThrow(): { settings: Settings; repoRoot: string } {
  const settings = loadSettings();
  const repoRoot = findRepoRoot(settings);
  if (!repoRoot) {
    throw new Error(
      "sanremes-qa-growth repo not found. Clone it (or set QA_GROWTH_ROOT), or use Settings → Choose repo folder."
    );
  }
  return { settings, repoRoot };
}

function saveImproveRun(
  repoRoot: string,
  run: {
    item: number; branch: string; verification: string; notes: string;
    checklist: { step: string; done: boolean }[];
  }
): ImproveRun {
  const items = readImprovements(repoRoot);
  const item = items.find((i) => i.id === run.item);
  if (!item) throw new Error(`No backlog item ${run.item}.`);
  const date = stamp();
  const file = `${item.slug}-${date}.md`;
  const dir = path.join(repoRoot, "improve", "runs");
  fs.mkdirSync(dir, { recursive: true }); // created on first use
  const text = renderRunRecord({
    item: run.item, title: item.title, date,
    branch: run.branch, verification: run.verification,
    notes: run.notes, checklist: run.checklist,
  });
  fs.writeFileSync(path.join(dir, file), text);
  return parseRunRecord(file, text);
}

// ---------------------------------------------------------------------------
// Repo setup: clone + SanRemes picker (the first-run path)
// ---------------------------------------------------------------------------

function emitCloneProgress(text: string): void {
  mainWindow?.webContents.send("qa:clone-progress", { text });
}

/** Clone the qa-growth repo into <parent>/sanremes-qa-growth.
 *  Throws with a plain-language reason when git is missing, the target
 *  already exists as something else, or the clone fails. On success the
 *  folder is saved as the repo root and the loaded state is returned. */
async function cloneRepo(parentDir?: string): Promise<AppState> {
  if (!commandExists("git")) {
    throw new Error(
      isWin
        ? "git is not on PATH — install Git for Windows first: winget install Git.Git — then restart the app and try Clone again."
        : "git is not on PATH — install git, then try Clone again."
    );
  }
  const parent = parentDir || defaultCloneParent();
  if (!parent) throw new Error("No folder to clone into — pick a folder first.");
  const target = path.join(parent, "sanremes-qa-growth");
  if (fs.existsSync(target)) {
    if (hasRepoLayout(target)) {
      // Already there — adopt it instead of failing.
      const settings = { ...loadSettings(), repoRoot: target };
      saveSettingsFile(settings);
      emitCloneProgress("Repo already present — using it.");
      return getState();
    }
    throw new Error(
      `${target} already exists and is not a sanremes-qa-growth checkout. Pick a different folder, or delete/rename it first.`
    );
  }
  fs.mkdirSync(parent, { recursive: true });
  emitCloneProgress(`Cloning ${CLONE_URL} …`);
  const code: number | null = await new Promise((resolve) => {
    // git is an MSYS binary like bash: a Windows target path would have
    // its backslashes stripped from the argv, so clone into the POSIX form.
    const child = spawn("git", ["clone", CLONE_URL, toBashPath(target)], { stdio: ["ignore", "pipe", "pipe"] });
    child.stdout?.on("data", (d: Buffer) => emitCloneProgress(d.toString().trim()));
    child.stderr?.on("data", (d: Buffer) => emitCloneProgress(d.toString().trim()));
    child.once("close", resolve);
    child.once("error", () => resolve(null));
  });
  if (code !== 0) {
    throw new Error(`git clone failed (exit ${code ?? "?"}) — check the network and that ${CLONE_URL} is reachable, then try again.`);
  }
  if (!hasRepoLayout(target)) {
    throw new Error("Clone finished but the folder does not look like sanremes-qa-growth (missing qa/run-all.sh, marketing/queue.json, improve/improvements.md).");
  }
  const settings = { ...loadSettings(), repoRoot: target };
  saveSettingsFile(settings);
  emitCloneProgress("Clone complete — loading state.");
  return getState();
}

async function pickSanremesDir(): Promise<string | null> {
  if (!mainWindow) return null;
  const picked = await dialogImpl.showOpenDialog({
    properties: ["openDirectory"],
    title: "Choose the SanRemes checkout folder",
  });
  if (picked.canceled || !picked.filePaths[0]) return null;
  const dir = picked.filePaths[0];
  if (!looksLikeSanremesCheckout(dir)) {
    await dialogImpl.showMessageBox({
      type: "error",
      message: "That folder does not look like a SanRemes checkout (needs package.json and server/index.ts). Pick the folder that contains the SanRemes app.",
    });
    return null;
  }
  const settings = { ...loadSettings(), sanremesDir: dir };
  saveSettingsFile(settings);
  return dir;
}

function registerIpc(): void {
  ipcMain.handle("qa:get-state", async () => getState());

  ipcMain.handle("qa:run", async (_e, kind: "full" | "prompt", record: boolean) => {
    if (currentRun) return { error: "A QA run is already in progress." };
    const { settings, repoRoot } = stateOrThrow();
    const runId = `run-${runCounter + 1}`;
    void runQA(kind, record, settings, repoRoot);
    return { runId };
  });

  ipcMain.handle("qa:cancel", async (_e, runId: string) => {
    if (!currentRun || currentRun.runId !== runId) return false;
    try {
      currentRun.child.kill("SIGTERM");
    } catch {
      return false;
    }
    if (currentRun.recorder) void currentRun.recorder.stop();
    return true;
  });

  ipcMain.handle("qa:queue-approve", async (_e, index: number) => {
    const { repoRoot } = stateOrThrow();
    const posts = readQueue(repoRoot);
    if (!posts[index]) throw new Error(`No queue entry at index ${index}.`);
    posts[index].approved = true;
    writeQueue(repoRoot, posts);
    return posts;
  });

  ipcMain.handle("qa:queue-reject", async (_e, index: number) => {
    const { repoRoot } = stateOrThrow();
    const posts = readQueue(repoRoot);
    if (!posts[index]) throw new Error(`No queue entry at index ${index}.`);
    posts[index].approved = false;
    writeQueue(repoRoot, posts);
    return posts;
  });

  ipcMain.handle("qa:queue-check", async () => {
    const { repoRoot } = stateOrThrow();
    return runQueueCheck(repoRoot);
  });

  ipcMain.handle("qa:results-log", async () => {
    const { repoRoot } = stateOrThrow();
    return readResultsLog(repoRoot);
  });

  ipcMain.handle("qa:save-run", async (_e, run: {
    item: number; branch: string; verification: string; notes: string;
    checklist: { step: string; done: boolean }[];
  }) => {
    const { repoRoot } = stateOrThrow();
    return saveImproveRun(repoRoot, run);
  });

  ipcMain.handle("qa:get-deps", async () => checkDeps());

  ipcMain.handle("qa:get-settings", async () => loadSettings());

  // Saving settings must work even when the repo is still missing — the
  // old version returned getState() here, so saving just the SanRemes path
  // on a fresh install reported "Save failed".
  ipcMain.handle("qa:save-settings", async (_e, patch: Settings) => {
    const settings = { ...loadSettings(), ...patch };
    saveSettingsFile(settings);
    let state: AppState | null = null;
    try {
      state = await getState();
    } catch {
      state = null; // repo still not found — settings are saved anyway
    }
    return { settings, state };
  });

  ipcMain.handle("qa:pick-repo-root", async () => {
    if (!mainWindow) return null;
    const picked = await dialogImpl.showOpenDialog({
      properties: ["openDirectory"],
      title: "Choose the sanremes-qa-growth repo folder",
    });
    if (picked.canceled || !picked.filePaths[0]) return null;
    if (!hasRepoLayout(picked.filePaths[0])) {
      await dialogImpl.showMessageBox({
        type: "error",
        message: "That folder is not a sanremes-qa-growth checkout (needs qa/run-all.sh, marketing/queue.json, improve/improvements.md).",
      });
      return null;
    }
    const settings = { ...loadSettings(), repoRoot: picked.filePaths[0] };
    saveSettingsFile(settings);
    return getState();
  });

  ipcMain.handle("qa:pick-sanremes-dir", async () => pickSanremesDir());

  ipcMain.handle("qa:clone-repo", async (_e, parentDir?: string) => cloneRepo(parentDir));

  ipcMain.handle("qa:pick-clone-parent", async () => {
    if (!mainWindow) return null;
    const picked = await dialogImpl.showOpenDialog({
      properties: ["openDirectory", "createDirectory"],
      title: "Choose where to clone sanremes-qa-growth",
    });
    if (picked.canceled || !picked.filePaths[0]) return null;
    return picked.filePaths[0];
  });

  // Showcase: record -> render -> approve -> post. The app triggers the
  // showcase CLIs and shows their state; the gates (approval, configured
  // account) live in showcase/post/post.mjs, not here.
  ipcMain.handle("qa:showcase-state", async () => {
    const { repoRoot } = stateOrThrow();
    return readShowcaseState(repoRoot);
  });

  ipcMain.handle("qa:showcase-record-start", async (_e, scenario: string) => {
    const { repoRoot } = stateOrThrow();
    const res = await runShowcaseBash(repoRoot, "record/record.sh", ["start", scenario]);
    return { ok: res.code === 0, output: `${res.stdout}${res.stderr}`.trim() || "(no output)", state: await readShowcaseState(repoRoot) };
  });

  ipcMain.handle("qa:showcase-record-stop", async () => {
    const { repoRoot } = stateOrThrow();
    const res = await runShowcaseBash(repoRoot, "record/record.sh", ["stop"]);
    return { ok: res.code === 0, output: `${res.stdout}${res.stderr}`.trim() || "(no output)", state: await readShowcaseState(repoRoot) };
  });

  ipcMain.handle("qa:showcase-render", async (_e, scenario: string, input: string) => {
    const { repoRoot } = stateOrThrow();
    return showcaseRenderClip(repoRoot, scenario, input);
  });

  ipcMain.handle("qa:showcase-approve", async (_e, manifestFile: string) => {
    const { repoRoot } = stateOrThrow();
    return showcaseApproveClip(repoRoot, manifestFile);
  });

  ipcMain.handle("qa:showcase-post-check", async (_e, platform: string, file: string) => {
    const { repoRoot } = stateOrThrow();
    return showcasePostCheckClip(repoRoot, platform, file);
  });

  ipcMain.handle("qa:showcase-post", async (_e, platform: string, file: string) => {
    const { repoRoot } = stateOrThrow();
    return showcasePostClip(repoRoot, platform, file);
  });
}

// ---------------------------------------------------------------------------
// Headless self-test (verification on this VM — not a user feature)
// QA_GROWTH_SMOKE=ui|prompt|qa|queue  — runs the same code paths as the UI,
// prints a JSON result to stdout, then quits. See desktop/README.md.
// ---------------------------------------------------------------------------

async function smoke(): Promise<number> {
  const mode = process.env.QA_GROWTH_SMOKE ?? "";
  const out = (obj: unknown): void => {
    // eslint-disable-next-line no-console
    console.log(`SMOKE_RESULT ${JSON.stringify(obj)}`);
  };
  try {
    if (mode === "ui") {
      await app.whenReady();
      createWindow();
      await new Promise((r) => setTimeout(r, 2500));
      const dom = await mainWindow?.webContents.executeJavaScript(
        `({ title: document.title,
            setupVisible: !document.getElementById('setup-panel')?.hidden,
            depRows: document.querySelectorAll('[data-dep-row]').length,
            cloneBtnEnabled: !document.getElementById('btn-clone')?.disabled,
            pickBtnEnabled: !document.getElementById('btn-pick-repo-setup')?.disabled,
            sections: [...document.querySelectorAll('section[data-section]')].map(s => s.dataset.section),
            queueRows: document.querySelectorAll('[data-queue-row]').length,
            improveRows: document.querySelectorAll('[data-improve-row]').length,
            logText: (document.querySelector('#qa-log')?.textContent ?? '').length })`
      );
      let state: AppState | null = null;
      let stateError: string | null = null;
      try {
        state = await getState();
      } catch (e) {
        stateError = e instanceof Error ? e.message : String(e);
      }
      if (!state) {
        // Fresh first run: the setup panel (not a dead dashboard) must be
        // on screen with working Clone / Choose-folder actions.
        out({
          mode, ok: true, setup: true, dom, stateError,
          deps: checkDeps().map((d) => ({ name: d.name, ok: d.ok })),
        });
        return 0;
      }
      out({
        mode, ok: true, dom,
        repoRoot: state.repoRoot, sanremesDir: state.sanremesDir,
        queueCount: state.queue.length, queueCheck: state.queueCheck,
        improvements: state.improvements.map((i) => ({ id: i.id, status: i.status })),
        loopSteps: state.loopSteps.map((s) => s.n),
        recordSupported: state.recordSupported, ffmpeg: state.ffmpeg, xvfb: state.xvfb,
      });
      return 0;
    }
    if (mode === "setup") {
      // Full first-run flow, driven through the real preload bridge:
      // fresh settings -> setup panel -> save-settings without a repo ->
      // pick repo folder -> pick SanRemes checkout -> reset -> clone.
      // Env: QA_GROWTH_USER_DATA (clean), QA_GROWTH_SETUP_REPO (scratch
      // repo copy to pick/clone from), QA_GROWTH_SETUP_SANREMES (fake
      // SanRemes checkout dir), QA_GROWTH_CLONE_URL (file:// repo URL).
      const setupRepo = process.env.QA_GROWTH_SETUP_REPO ?? "";
      const setupSanremes = process.env.QA_GROWTH_SETUP_SANREMES ?? "";
      if (!setupRepo || !setupSanremes) {
        throw new Error("setup smoke needs QA_GROWTH_SETUP_REPO and QA_GROWTH_SETUP_SANREMES");
      }
      await app.whenReady();
      createWindow();
      await new Promise((r) => setTimeout(r, 2500));
      const dom = async (): Promise<Record<string, unknown>> =>
        (await mainWindow?.webContents.executeJavaScript(
          `({ setupVisible: !document.getElementById('setup-panel')?.hidden,
              depRows: document.querySelectorAll('[data-dep-row]').length,
              envLine: document.getElementById('env-line')?.textContent ?? '',
              sections: [...document.querySelectorAll('section[data-section]')].map(s => s.dataset.section),
              queueRows: document.querySelectorAll('[data-queue-row]').length })`
        )) as Record<string, unknown>;
      const waitFor = async (pred: () => Promise<boolean>, label: string, timeoutMs = 30000): Promise<void> => {
        const deadline = Date.now() + timeoutMs;
        for (;;) {
          if (await pred()) return;
          if (Date.now() > deadline) throw new Error(`setup smoke timed out waiting for: ${label}`);
          await new Promise((r) => setTimeout(r, 500));
        }
      };
      const first = await dom();
      if (!first.setupVisible) throw new Error("setup panel not visible on a fresh first run");
      if ((first.depRows as number) < 4) throw new Error(`expected >=4 dep rows, got ${first.depRows}`);
      // 1. Saving settings must work with no repo present.
      const savedNoRepo = await mainWindow?.webContents.executeJavaScript(
        `window.qaGrowth.saveSettings({ sanremesDir: ${JSON.stringify(setupSanremes)} })`
      ) as { settings: Settings; state: AppState | null };
      if (savedNoRepo.state !== null) throw new Error("save-settings without a repo should return state: null");
      if (loadSettings().sanremesDir !== setupSanremes) throw new Error("sanremesDir was not persisted");
      // 2. Pick the repo folder (dialog stubbed) — dashboard must render.
      dialogImpl.showOpenDialog = (async () => ({
        canceled: false, filePaths: [setupRepo],
      })) as typeof dialogImpl.showOpenDialog;
      await mainWindow?.webContents.executeJavaScript(
        `document.getElementById('btn-pick-repo-setup').click()`
      );
      await waitFor(async () => !((await dom()).setupVisible as boolean), "dashboard after repo pick");
      const afterPick = await dom();
      if (((afterPick.queueRows as number) ?? 0) < 1) throw new Error("queue did not render after repo pick");
      // 3. Pick the SanRemes checkout (dialog stubbed) — must save.
      dialogImpl.showOpenDialog = (async () => ({
        canceled: false, filePaths: [setupSanremes],
      })) as typeof dialogImpl.showOpenDialog;
      await mainWindow?.webContents.executeJavaScript(
        `document.getElementById('btn-pick-sanremes').click()`
      );
      await waitFor(async () => loadSettings().sanremesDir === setupSanremes, "sanremesDir saved after pick");
      // 4. Reset to a fresh state, then Clone from the local file:// URL.
      try { fs.unlinkSync(settingsPath()); } catch { /* already gone */ }
      await mainWindow?.webContents.reload();
      await new Promise((r) => setTimeout(r, 2500));
      const reset = await dom();
      if (!reset.setupVisible) throw new Error("setup panel not visible again after settings reset");
      await mainWindow?.webContents.executeJavaScript(
        `document.getElementById('btn-clone').click()`
      );
      await waitFor(async () => !((await dom()).setupVisible as boolean), "dashboard after clone", 60000);
      const clonedRoot = path.join(defaultCloneParent(), "sanremes-qa-growth");
      if (!hasRepoLayout(clonedRoot)) throw new Error(`cloned folder ${clonedRoot} has no repo layout`);
      const afterClone = await dom();
      out({
        mode, ok: true, first, afterPick, afterClone,
        clonedRoot, sanremesDir: loadSettings().sanremesDir,
      });
      return 0;
    }
    if (mode === "prompt" || mode === "qa") {
      await app.whenReady();
      const { settings, repoRoot } = stateOrThrow();
      const record = process.env.QA_GROWTH_SMOKE_RECORD === "1";
      const result = await runQA(mode === "qa" ? "full" : "prompt", record, settings, repoRoot);
      out({ mode, ok: true, result: { ...result, output: result.output.slice(-2000) } });
      return 0;
    }
    if (mode === "queue") {
      await app.whenReady();
      const { repoRoot } = stateOrThrow();
      const before = readQueue(repoRoot);
      const posts = readQueue(repoRoot);
      posts[0].approved = true;
      writeQueue(repoRoot, posts);
      const afterApprove = readQueue(repoRoot);
      posts[0].approved = false;
      writeQueue(repoRoot, posts);
      const afterReject = readQueue(repoRoot);
      out({
        mode, ok: true,
        beforeApproved: before[0]?.approved,
        afterApproveApproved: afterApprove[0]?.approved,
        afterRejectApproved: afterReject[0]?.approved,
        queueCheck: await runQueueCheck(repoRoot),
      });
      return 0;
    }
    if (mode === "improve") {
      await app.whenReady();
      const { repoRoot } = stateOrThrow();
      const saved = saveImproveRun(repoRoot, {
        item: 2,
        branch: "improve/cmd-auto-open",
        verification: "smoke test — not a real verification",
        notes: "Smoke-test record; delete me.",
        checklist: [
          { step: "0. Guard — check for duplication BEFORE starting", done: true },
          { step: "1. Pick a backlog item", done: true },
        ],
      });
      out({ mode, ok: true, saved, runs: readRuns(repoRoot).map((r) => r.file) });
      return 0;
    }
    // eslint-disable-next-line no-console
    console.error(`Unknown QA_GROWTH_SMOKE mode: ${mode} (ui|prompt|qa|queue|improve|setup)`);
    return 2;
  } catch (e) {
    out({ mode, ok: false, error: e instanceof Error ? e.message : String(e) });
    return 1;
  }
}

void app.whenReady().then(async () => {
  registerIpc();
  if (process.env.QA_GROWTH_SMOKE) {
    const code = await smoke();
    app.exit(code);
    return;
  }
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (!isWin) app.quit();
});

app.on("before-quit", () => {
  if (currentRun) {
    try {
      currentRun.child.kill("SIGTERM");
    } catch {
      /* already gone */
    }
    if (currentRun.recorder) void currentRun.recorder.stop();
  }
});
