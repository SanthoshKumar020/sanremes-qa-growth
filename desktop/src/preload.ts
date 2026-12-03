// Preload bridge: exposes a narrow, typed API to the renderer.
// The renderer has no Node access; everything goes through here.
import { contextBridge, ipcRenderer } from "electron";
import type { AppState, QAGrowthAPI, QAResult, QueueCheckResult, QueuePost, Settings, ImproveRun } from "./api";

const api: QAGrowthAPI = {
  getState: (): Promise<AppState> => ipcRenderer.invoke("qa:get-state"),
  runQA: (kind, record) => ipcRenderer.invoke("qa:run", kind, record),
  cancelQA: (runId) => ipcRenderer.invoke("qa:cancel", runId),
  queueApprove: (index): Promise<QueuePost[]> => ipcRenderer.invoke("qa:queue-approve", index),
  queueReject: (index): Promise<QueuePost[]> => ipcRenderer.invoke("qa:queue-reject", index),
  refreshQueueCheck: (): Promise<QueueCheckResult> => ipcRenderer.invoke("qa:queue-check"),
  getResultsLog: (): Promise<string> => ipcRenderer.invoke("qa:results-log"),
  saveImproveRun: (run): Promise<ImproveRun> => ipcRenderer.invoke("qa:save-run", run),
  saveSettings: (settings: Settings): Promise<AppState> => ipcRenderer.invoke("qa:save-settings", settings),
  pickRepoRoot: (): Promise<AppState | null> => ipcRenderer.invoke("qa:pick-repo-root"),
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
