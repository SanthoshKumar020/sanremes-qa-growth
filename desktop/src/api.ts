// Shared types between the main process, the preload bridge and the renderer.
// Type-only: nothing in this file is imported at runtime by the renderer.

export interface QACheck {
  name: string;
  status: "PASS" | "FAIL" | "SKIP";
}

export type QARunStatus = "pass" | "fail" | "not-available" | "error";

export interface QAResult {
  kind: "full" | "prompt";
  runId: string;
  code: number | null;
  status: QARunStatus;
  checks: QACheck[];
  verdict: string;
  output: string;
  logFile: string | null;
  recording: string | null;
  recordingError: string | null;
}

export interface QueuePost {
  date: string;
  time: string;
  platform: string;
  account: string;
  feature: string;
  format: string;
  hook: string;
  caption: string;
  link: string;
  approved: boolean;
  [key: string]: unknown;
}

export interface QueueCheckResult {
  pass: boolean;
  output: string;
}

export interface ImproveItem {
  id: number;
  title: string;
  status: string;
  slug: string;
  problem: string;
  proposal: string;
  acceptance: string;
  verification: string;
  notes: string[];
  raw: string;
}

export interface LoopStep {
  n: string;
  title: string;
  body: string;
}

export interface ImproveRun {
  file: string;
  item: number;
  title: string;
  date: string;
  branch: string;
  verification: string;
  notes: string;
  checklist: { step: string; done: boolean }[];
}

export interface Settings {
  repoRoot?: string;
  sanremesDir?: string;
}

/** One dependency check (git, bash, node, ffmpeg; Xvfb on Linux). */
export interface DepCheck {
  name: string;
  ok: boolean;
  detail: string;
  installHint: string;
  unlocks: string;
}

/** One showcase posting account, from showcase/accounts.yaml. */
export interface ShowcaseAccount {
  platform: string;
  handle: string;
  display: string;
  status: string; // pending | not-created | existing | ready
  configured: boolean;
  ready: boolean; // status === "ready" && configured === true
  readyReason: string; // plain language when not ready
}

/** One showcase scenario, from showcase/scenarios/*.yaml. */
export interface ShowcaseScenario {
  id: string;
  title: string;
  queue: string | null;
  channels: string[];
  format: string; // video | carousel
  duration_target_seconds: number | null;
  hook: string;
}

/** One rendered clip, from its showcase/out/*.manifest.json. */
export interface ShowcaseClip {
  file: string;
  scenario: string;
  title: string;
  width: number;
  height: number;
  duration_seconds: number;
  approved: boolean;
  posted: Record<string, { id: string; url: string | null; at: string }>;
  manifestFile: string;
}

/** The Showcase section's state. available is false when node is missing
 *  (the showcase CLIs are node scripts) or the showcase/ folder is absent;
 *  the section then shows the reason instead of buttons. */
export interface ShowcaseState {
  available: boolean;
  unavailableReason: string | null;
  scenarios: ShowcaseScenario[];
  accounts: ShowcaseAccount[];
  clips: ShowcaseClip[];
  record: { obs_reachable: boolean; recording: boolean; scenario: string; started_at: string } | null;
  recordError: string | null;
}

/** Saving settings works even when the repo is still missing, so the
 *  loaded state is null on a fresh install until a repo is found. */
export interface SaveSettingsResult {
  settings: Settings;
  state: AppState | null;
}

export interface AppState {
  repoRoot: string;
  sanremesDir: string;
  platform: string;
  ffmpeg: boolean;
  xvfb: boolean;
  recordSupported: string | null; // null = supported; otherwise the reason it is not
  deps: DepCheck[];
  queue: QueuePost[];
  queueError: string | null; // set when marketing/queue.json could not be read
  queueCheck: QueueCheckResult;
  resultsLog: string;
  improvements: ImproveItem[];
  loopSteps: LoopStep[];
  runs: ImproveRun[];
  recordings: string[];
  showcase: ShowcaseState;
}

export interface QAGrowthAPI {
  getState: () => Promise<AppState>;
  getDeps: () => Promise<DepCheck[]>;
  getSettings: () => Promise<Settings>;
  runQA: (kind: "full" | "prompt", record: boolean) => Promise<{ runId: string } | { error: string }>;
  cancelQA: (runId: string) => Promise<boolean>;
  queueApprove: (index: number) => Promise<QueuePost[]>;
  queueReject: (index: number) => Promise<QueuePost[]>;
  refreshQueueCheck: () => Promise<{ pass: boolean; output: string }>;
  getResultsLog: () => Promise<string>;
  saveImproveRun: (run: {
    item: number;
    branch: string;
    verification: string;
    notes: string;
    checklist: { step: string; done: boolean }[];
  }) => Promise<ImproveRun>;
  saveSettings: (settings: Settings) => Promise<SaveSettingsResult>;
  pickRepoRoot: () => Promise<AppState | null>;
  pickSanremesDir: () => Promise<string | null>;
  cloneRepo: (parentDir?: string) => Promise<AppState>;
  pickCloneParent: () => Promise<string | null>;
  getShowcaseState: () => Promise<ShowcaseState>;
  showcaseRecordStart: (scenario: string) => Promise<{ ok: boolean; output: string; state: ShowcaseState }>;
  showcaseRecordStop: () => Promise<{ ok: boolean; output: string; state: ShowcaseState }>;
  showcaseRender: (scenario: string, input: string) => Promise<{ ok: boolean; output: string }>;
  showcaseApprove: (manifestFile: string) => Promise<ShowcaseClip[]>;
  showcasePostCheck: (platform: string, file: string) => Promise<{ ok: boolean; reason: string }>;
  showcasePost: (platform: string, file: string) => Promise<{ ok: boolean; output: string }>;
  onCloneProgress: (cb: (ev: { text: string }) => void) => () => void;
  onQAOutput: (cb: (ev: { runId: string; text: string }) => void) => () => void;
  onQADone: (cb: (r: QAResult) => void) => () => void;
}
