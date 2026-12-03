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

export interface AppState {
  repoRoot: string;
  sanremesDir: string;
  platform: string;
  ffmpeg: boolean;
  xvfb: boolean;
  recordSupported: string | null; // null = supported; otherwise the reason it is not
  queue: QueuePost[];
  queueCheck: QueueCheckResult;
  resultsLog: string;
  improvements: ImproveItem[];
  loopSteps: LoopStep[];
  runs: ImproveRun[];
  recordings: string[];
}

export interface QAGrowthAPI {
  getState: () => Promise<AppState>;
  runQA: (kind: "full" | "prompt", record: boolean) => Promise<{ runId: string } | { error: string }>;
  cancelQA: (runId: string) => Promise<boolean>;
  queueApprove: (index: number) => Promise<QueuePost[]>;
  queueReject: (index: number) => Promise<QueuePost[]>;
  refreshQueueCheck: () => Promise<QueueCheckResult>;
  getResultsLog: () => Promise<string>;
  saveImproveRun: (run: {
    item: number;
    branch: string;
    verification: string;
    notes: string;
    checklist: { step: string; done: boolean }[];
  }) => Promise<ImproveRun>;
  saveSettings: (settings: Settings) => Promise<AppState>;
  pickRepoRoot: () => Promise<AppState | null>;
  onQAOutput: (cb: (ev: { runId: string; text: string }) => void) => () => void;
  onQADone: (cb: (result: QAResult) => void) => () => void;
}
