// Preload bridge: exposes a narrow, typed API to the renderer.
// The renderer has no Node access; everything goes through here.
import { contextBridge, ipcRenderer } from "electron";
import type { AppState, DepCheck, QAGrowthAPI, QAResult, QueueCheckResult, QueuePost, SaveSettingsResult, Settings, ImproveRun, ShowcaseState, ShowcaseClip } from "./api";

const api: QAGrowthAPI = {
  getState: (): Promise<AppState> => ipcRenderer.invoke("qa:get-state"),
  getDeps: (): Promise<DepCheck[]> => ipcRenderer.invoke("qa:get-deps"),
  getSettings: (): Promise<Settings> => ipcRenderer.invoke("qa:get-settings"),
  runQA: (kind, record) => ipcRenderer.invoke("qa:run", kind, record),
  cancelQA: (runId) => ipcRenderer.invoke("qa:cancel", runId),
  queueApprove: (index): Promise<QueuePost[]> => ipcRenderer.invoke("qa:queue-approve", index),
  queueReject: (index): Promise<QueuePost[]> => ipcRenderer.invoke("qa:queue-reject", index),
  refreshQueueCheck: (): Promise<QueueCheckResult> => ipcRenderer.invoke("qa:queue-check"),
  getResultsLog: (): Promise<string> => ipcRenderer.invoke("qa:results-log"),
  saveImproveRun: (run): Promise<ImproveRun> => ipcRenderer.invoke("qa:save-run", run),
  saveSettings: (settings: Settings): Promise<SaveSettingsResult> => ipcRenderer.invoke("qa:save-settings", settings),
  pickRepoRoot: (): Promise<AppState | null> => ipcRenderer.invoke("qa:pick-repo-root"),
  pickSanremesDir: (): Promise<string | null> => ipcRenderer.invoke("qa:pick-sanremes-dir"),
  cloneRepo: (parentDir?: string): Promise<AppState> => ipcRenderer.invoke("qa:clone-repo", parentDir),
  pickCloneParent: (): Promise<string | null> => ipcRenderer.invoke("qa:pick-clone-parent"),
  getShowcaseState: (): Promise<ShowcaseState> => ipcRenderer.invoke("qa:showcase-state"),
  showcaseRecordStart: (scenario: string) => ipcRenderer.invoke("qa:showcase-record-start", scenario),
  showcaseRecordStop: () => ipcRenderer.invoke("qa:showcase-record-stop"),
  showcaseRender: (scenario: string, input: string) => ipcRenderer.invoke("qa:showcase-render", scenario, input),
  showcaseApprove: (manifestFile: string): Promise<ShowcaseClip[]> => ipcRenderer.invoke("qa:showcase-approve", manifestFile),
  showcasePostCheck: (platform: string, file: string) => ipcRenderer.invoke("qa:showcase-post-check", platform, file),
  showcasePost: (platform: string, file: string) => ipcRenderer.invoke("qa:showcase-post", platform, file),
  onCloneProgress: (cb) => {
    const listener = (_e: unknown, ev: { text: string }): void => cb(ev);
    ipcRenderer.on("qa:clone-progress", listener);
    return () => ipcRenderer.removeListener("qa:clone-progress", listener);
  },
  onQAOutput: (cb) => {
    const listener = (_e: unknown, ev: { runId: string; text: string }): void => cb(ev);
    ipcRenderer.on("qa:output", listener);
    return () => ipcRenderer.removeListener("qa:output", listener);
  },
  onQADone: (cb) => {
    const listener = (_e: unknown, result: QAResult): void => cb(result);
    ipcRenderer.on("qa:done", listener);
    return () => ipcRenderer.removeListener("qa:done", listener);
  },
};

contextBridge.exposeInMainWorld("qaGrowth", api);
