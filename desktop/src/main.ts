// SanRemes QA + Growth — desktop shell (main process).
// A shell around the existing qa/ scripts, marketing/queue.json and
// improve/ backlog. It runs scripts, streams their output, and tracks state.
// It never posts anything and never implements features itself.
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { spawn, execFile, execFileSync, type ChildProcess } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { parseImprovements, parseLoopSteps, parseQAOutput, parseRunRecord, renderRunRecord } from "./lib";
import type {
  AppState, ImproveItem, ImproveRun, LoopStep, QAResult, QueueCheckResult,
  QueuePost, Settings,
} from "./api";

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

async function getState(): Promise<AppState> {
  const settings = loadSettings();
  const repoRoot = findRepoRoot(settings);
  if (!repoRoot) {
    throw new Error(
      "sanremes-qa-growth repo not found. Clone it (or set QA_GROWTH_ROOT), or use Settings → Choose repo folder."
    );
  }
  const queue = readQueue(repoRoot);
  return {
    repoRoot,
    sanremesDir: settings.sanremesDir ?? process.env.SANREMES_DIR ?? DEFAULT_SANREMES_DIR,
    platform: process.platform,
    ffmpeg: commandExists("ffmpeg"),
    xvfb: commandExists("Xvfb"),
    recordSupported: recordSupported(),
    queue,
    queueCheck: await runQueueCheck(repoRoot),
    resultsLog: readResultsLog(repoRoot),
    improvements: readImprovements(repoRoot),
    loopSteps: readLoopSteps(repoRoot),
    runs: readRuns(repoRoot),
    recordings: listRecordings(repoRoot),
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
  const scriptPath = path.join(repoRoot, "qa", script);
  const sanremesDir = settings.sanremesDir ?? process.env.SANREMES_DIR ?? DEFAULT_SANREMES_DIR;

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

  const env: Record<string, string | undefined> = { ...process.env, SANREMES_DIR: sanremesDir };
  if (display) env.DISPLAY = display;
  // The qa scripts are bash; on the Windows laptop that is Git Bash on PATH.
  const child = spawn("bash", [scriptPath], {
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

  ipcMain.handle("qa:save-settings", async (_e, patch: Settings) => {
    const settings = { ...loadSettings(), ...patch };
    saveSettingsFile(settings);
    return getState();
  });

  ipcMain.handle("qa:pick-repo-root", async () => {
    if (!mainWindow) return null;
    const picked = await dialog.showOpenDialog(mainWindow, {
      properties: ["openDirectory"],
      title: "Choose the sanremes-qa-growth repo folder",
    });
    if (picked.canceled || !picked.filePaths[0]) return null;
    if (!hasRepoLayout(picked.filePaths[0])) {
      await dialog.showMessageBox(mainWindow, {
        type: "error",
        message: "That folder is not a sanremes-qa-growth checkout (needs qa/run-all.sh, marketing/queue.json, improve/improvements.md).",
      });
      return null;
    }
    const settings = { ...loadSettings(), repoRoot: picked.filePaths[0] };
    saveSettingsFile(settings);
    return getState();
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
      const state = await getState();
      const dom = await mainWindow?.webContents.executeJavaScript(
        `({ title: document.title,
            sections: [...document.querySelectorAll('section[data-section]')].map(s => s.dataset.section),
            queueRows: document.querySelectorAll('[data-queue-row]').length,
            improveRows: document.querySelectorAll('[data-improve-row]').length,
            logText: (document.querySelector('#qa-log')?.textContent ?? '').length })`
      );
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
    console.error(`Unknown QA_GROWTH_SMOKE mode: ${mode} (ui|prompt|qa|queue)`);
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
