// Renderer: plain DOM, no framework. Talks to the main process only through
// the preload bridge (window.qaGrowth). No Node access here.
interface QueuePost {
  date: string; time: string; platform: string; account: string;
  feature: string; format: string; hook: string; caption: string;
  link: string; approved: boolean;
}
interface QACheck { name: string; status: "PASS" | "FAIL" | "SKIP"; }
interface QAResult {
  kind: "full" | "prompt"; runId: string; code: number | null;
  status: "pass" | "fail" | "not-available" | "error";
  checks: QACheck[]; verdict: string; output: string;
  logFile: string | null; recording: string | null; recordingError: string | null;
}
interface ImproveItem {
  id: number; title: string; status: string; slug: string;
  problem: string; proposal: string; acceptance: string;
  verification: string; notes: string[];
}
interface LoopStep { n: string; title: string; body: string; }
interface ImproveRun {
  file: string; item: number; title: string; date: string;
  branch: string; verification: string; notes: string;
  checklist: { step: string; done: boolean }[];
}
interface AppState {
  repoRoot: string; sanremesDir: string; platform: string;
  ffmpeg: boolean; xvfb: boolean; recordSupported: string | null;
  queue: QueuePost[]; queueCheck: { pass: boolean; output: string };
  resultsLog: string; improvements: ImproveItem[]; loopSteps: LoopStep[];
  runs: ImproveRun[]; recordings: string[];
}
interface QAGrowthAPI {
  getState: () => Promise<AppState>;
  runQA: (kind: "full" | "prompt", record: boolean) => Promise<{ runId: string } | { error: string }>;
  cancelQA: (runId: string) => Promise<boolean>;
  queueApprove: (index: number) => Promise<QueuePost[]>;
  queueReject: (index: number) => Promise<QueuePost[]>;
  refreshQueueCheck: () => Promise<{ pass: boolean; output: string }>;
  getResultsLog: () => Promise<string>;
  saveImproveRun: (run: { item: number; branch: string; verification: string; notes: string; checklist: { step: string; done: boolean }[] }) => Promise<ImproveRun>;
  saveSettings: (s: { sanremesDir?: string }) => Promise<AppState>;
  pickRepoRoot: () => Promise<AppState | null>;
  onQAOutput: (cb: (ev: { runId: string; text: string }) => void) => () => void;
  onQADone: (cb: (r: QAResult) => void) => () => void;
}

const api = (window as unknown as { qaGrowth: QAGrowthAPI }).qaGrowth;

const $ = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing element #${id}`);
  return el;
};
const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

let state: AppState | null = null;
let currentRunId: string | null = null;
let selectedItem: ImproveItem | null = null;

// ---------------------------------------------------------------------------
// QA section
// ---------------------------------------------------------------------------

function setQaStatus(text: string, cls: string): void {
  const el = $("qa-status");
  el.textContent = text;
  el.className = `badge ${cls}`;
}

function appendLog(text: string): void {
  const log = $("qa-log");
  if (log.dataset.fresh !== "1") {
    log.textContent = "";
    log.dataset.fresh = "1";
  }
  log.textContent += text;
  log.scrollTop = log.scrollHeight;
}

function renderChecks(checks: QACheck[]): void {
  $("qa-checks").innerHTML = checks
    .map((c) => {
      const cls = c.status === "PASS" ? "pass" : c.status === "FAIL" ? "fail" : "na";
      return `<li><span class="badge ${cls}">${c.status}</span> ${esc(c.name)}</li>`;
    })
    .join("");
}

function renderVerdict(result: QAResult): void {
  const cls =
    result.status === "pass" ? "pass"
    : result.status === "fail" ? "fail"
    : result.status === "not-available" ? "na"
    : "fail";
  const label =
    result.status === "pass" ? "ALL PASS"
    : result.status === "fail" ? "FAILURES"
    : result.status === "not-available" ? "NOT AVAILABLE HERE"
    : "ERROR";
  $("qa-verdict").innerHTML =
    `<span class="badge ${cls}">${label}</span> ${esc(result.verdict)} ` +
    `<span class="muted">(exit ${result.code === null ? "n/a" : result.code})</span>`;
  $("qa-logfile").textContent = result.logFile ? `Run log: ${result.logFile}` : "";
  if (result.recording) {
    $("recordings-list").textContent = state
      ? [...state.recordings, result.recording].join(", ")
      : result.recording;
  }
  if (result.recordingError) {
    $("qa-warn").innerHTML = `<div class="error-box">Recording failed: ${esc(result.recordingError)}</div>`;
  }
}

async function startRun(kind: "full" | "prompt"): Promise<void> {
  const record = ($("record-toggle") as HTMLInputElement).checked;
  $("qa-warn").innerHTML = "";
  const res = await api.runQA(kind, record);
  if ("error" in res) {
    $("qa-warn").innerHTML = `<div class="error-box">${esc(res.error)}</div>`;
    return;
  }
  currentRunId = res.runId;
  ($("qa-log") as HTMLElement).dataset.fresh = "";
  ($("btn-full") as HTMLButtonElement).disabled = true;
  ($("btn-prompt") as HTMLButtonElement).disabled = true;
  ($("btn-cancel") as HTMLButtonElement).disabled = false;
  setQaStatus("running…", "running");
  $("qa-checks").innerHTML = "";
  $("qa-verdict").innerHTML = "";
}

api.onQAOutput((ev) => {
  if (ev.runId === currentRunId) appendLog(ev.text);
});

api.onQADone((result) => {
  if (result.runId !== currentRunId) return;
  currentRunId = null;
  ($("btn-full") as HTMLButtonElement).disabled = false;
  ($("btn-prompt") as HTMLButtonElement).disabled = false;
  ($("btn-cancel") as HTMLButtonElement).disabled = true;
  setQaStatus(
    result.status === "pass" ? "all pass"
    : result.status === "not-available" ? "not available"
    : result.status === "fail" ? "failures" : "error",
    result.status === "pass" ? "pass" : result.status === "not-available" ? "na" : "fail"
  );
  renderChecks(result.checks);
  renderVerdict(result);
  void refreshStateQuiet();
});

async function refreshStateQuiet(): Promise<void> {
  try {
    state = await api.getState();
    $("recordings-list").textContent = state.recordings.length
      ? state.recordings.join(", ")
      : "(none yet)";
  } catch {
    /* keep the last good state on screen */
  }
}

// ---------------------------------------------------------------------------
// Marketing section
// ---------------------------------------------------------------------------

function renderQueueCheck(check: { pass: boolean; output: string }): void {
  $("queue-check-banner").innerHTML = check.pass
    ? `<div class="warn" style="background:#dff2e3;border-color:#9fd0a8">Queue check: PASS — ${esc(check.output)}</div>`
    : `<div class="error-box">Queue check: FAIL — nothing may post until this passes.<br>${esc(check.output)}</div>`;
  $("queue-check-line").textContent = check.pass ? "Passes — posting is allowed (browser only)." : "Fails — fix the queue before anything posts.";
}

function renderQueue(posts: QueuePost[]): void {
  const body = $("queue-body");
  if (posts.length === 0) {
    body.innerHTML = `<tr><td colspan="6" class="muted">Queue is empty.</td></tr>`;
    return;
  }
  body.innerHTML = posts
    .map((p, i) => {
      const badge = p.approved
        ? `<span class="badge pass">approved</span>`
        : `<span class="badge idle">not approved</span>`;
      return `<tr data-queue-row="${i}">
        <td>${esc(p.date)}<br><span class="muted">${esc(p.time)}</span></td>
        <td>${esc(p.platform)}<br><span class="muted">${esc(p.account)}</span></td>
        <td>${esc(p.feature)}<br><span class="muted">${esc(p.format)}</span></td>
        <td>${esc(p.hook)}<br><span class="muted">${esc(p.caption.slice(0, 120))}${p.caption.length > 120 ? "…" : ""}</span></td>
        <td>${badge}</td>
        <td><button class="approve" data-approve="${i}">Approve</button>
            <button data-reject="${i}">Reject</button></td>
      </tr>`;
    })
    .join("");
  body.querySelectorAll("[data-approve]").forEach((b) =>
    b.addEventListener("click", async () => {
      const posts2 = await api.queueApprove(Number((b as HTMLElement).dataset.approve));
      renderQueue(posts2);
      renderQueueCheck(await api.refreshQueueCheck());
    })
  );
  body.querySelectorAll("[data-reject]").forEach((b) =>
    b.addEventListener("click", async () => {
      const posts2 = await api.queueReject(Number((b as HTMLElement).dataset.reject));
      renderQueue(posts2);
      renderQueueCheck(await api.refreshQueueCheck());
    })
  );
}

// ---------------------------------------------------------------------------
// Improvements section
// ---------------------------------------------------------------------------

function renderImprovements(items: ImproveItem[], steps: LoopStep[], runs: ImproveRun[]): void {
  $("improve-guard").innerHTML =
    "<b>Duplication guard (IMPROVE-LOOP.md step 0):</b> check every item against work already in flight — " +
    "the <b>gstack pack</b> (being built now) and the <b>Hermes mapping</b> (queued next). " +
    "If an item overlaps either, mark it skipped in improvements.md and do not start it.";
  const list = $("improve-list");
  list.innerHTML = items
    .map((it) => `<button data-improve-row="${it.id}" data-item="${it.id}">#${it.id} · ${esc(it.title)} <span class="badge ${it.status === "open" ? "idle" : it.status === "done" ? "pass" : "na"}">${esc(it.status)}</span></button>`)
    .join("") || `<p class="muted">No backlog items found.</p>`;
  list.querySelectorAll("[data-item]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = Number((b as HTMLElement).dataset.item);
      selectedItem = items.find((i) => i.id === id) ?? null;
      list.querySelectorAll("button").forEach((x) => x.classList.remove("selected"));
      b.classList.add("selected");
      renderImproveDetail(steps);
    })
  );
  $("runs-list").innerHTML = runs.length
    ? runs.map((r) => `<li><b>${esc(r.file)}</b> — item ${r.item} · ${esc(r.date)} · branch: ${esc(r.branch || "(none)")} · verification: ${esc(r.verification || "(none)")}</li>`).join("")
    : `<li class="muted">No runs recorded yet. Runs are saved to improve/runs/ when a loop is worked.</li>`;
}

function renderImproveDetail(steps: LoopStep[]): void {
  const it = selectedItem;
  const detail = $("improve-detail");
  if (!it) {
    detail.innerHTML = `<p class="muted">Pick an item to see its details and the loop steps.</p>`;
    return;
  }
  const field = (label: string, value: string): string =>
    value ? `<p><b>${label}.</b> ${esc(value)}</p>` : "";
  detail.innerHTML = `
    <h3 style="margin-top:0">#${it.id} · ${esc(it.title)}</h3>
    <p><span class="badge ${it.status === "open" ? "idle" : it.status === "done" ? "pass" : "na"}">${esc(it.status)}</span></p>
    ${field("Problem", it.problem)}
    ${field("Proposed change", it.proposal)}
    ${field("Acceptance criteria", it.acceptance)}
    ${field("Verification plan", it.verification)}
    ${it.notes.map((n) => `<p class="muted">${esc(n)}</p>`).join("")}
    <h4>Improve loop — track the run (agent work, not automation)</h4>
    <ol class="checklist" id="loop-checklist">
      ${steps.map((s) => `<li><label><input type="checkbox" data-step="${esc(s.n)}. ${esc(s.title)}"> <b>${esc(s.n)}. ${esc(s.title)}</b></label><div class="muted">${esc(s.body.split("\n")[0] ?? "")}</div></li>`).join("")}
    </ol>
    <div class="field"><label>Branch (e.g. improve/cmd-auto-open)</label><input type="text" id="run-branch" placeholder="improve/<short-name>"></div>
    <div class="field"><label>Verification result</label><input type="text" id="run-verification" placeholder="e.g. focused tests 12/12 green; packaged run laptop-only"></div>
    <div class="field"><label>Notes</label><textarea id="run-notes" placeholder="What was checked, what is still untested, what the user must decide."></textarea></div>
    <div class="row"><button id="btn-save-run" class="primary">Save run record to improve/runs/</button><span id="run-msg" class="muted"></span></div>
    <p class="muted">Saving a record does not implement anything — it records the branch + verification of loop work done by an agent, so the app and the docs never disagree.</p>
  `;
  $("btn-save-run").addEventListener("click", async () => {
    const checklist = Array.from(document.querySelectorAll<HTMLInputElement>("#loop-checklist input[type=checkbox]")).map((c) => ({
      step: c.dataset.step ?? "",
      done: c.checked,
    }));
    try {
      const saved = await api.saveImproveRun({
        item: it.id,
        branch: ($("run-branch") as HTMLInputElement).value.trim(),
        verification: ($("run-verification") as HTMLInputElement).value.trim(),
        notes: ($("run-notes") as HTMLTextAreaElement).value.trim(),
        checklist,
      });
      $("run-msg").textContent = `Saved ${saved.file}`;
      const fresh = await api.getState();
      state = fresh;
      renderImprovements(fresh.improvements, fresh.loopSteps, fresh.runs);
      selectedItem = fresh.improvements.find((i) => i.id === it.id) ?? null;
      renderImproveDetail(fresh.loopSteps);
    } catch (e) {
      $("run-msg").textContent = `Save failed: ${e instanceof Error ? e.message : String(e)}`;
    }
  });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

async function boot(): Promise<void> {
  try {
    state = await api.getState();
  } catch (e) {
    $("env-line").textContent = `Could not load state: ${e instanceof Error ? e.message : String(e)}`;
    $("qa-warn").innerHTML = `<div class="error-box">${esc(e instanceof Error ? e.message : String(e))}</div>`;
    return;
  }
  $("env-line").innerHTML =
    `Repo: <code>${esc(state.repoRoot)}</code> · SanRemes checkout: <code>${esc(state.sanremesDir)}</code> · ` +
    `Platform: ${esc(state.platform)} · ffmpeg: ${state.ffmpeg ? "yes" : "no"} · Xvfb: ${state.xvfb ? "yes" : "no"}`;
  ($("set-repo") as HTMLInputElement).value = state.repoRoot;
  ($("set-sanremes") as HTMLInputElement).value = state.sanremesDir;

  const recordNote = $("record-note");
  const toggle = $("record-toggle") as HTMLInputElement;
  if (state.recordSupported === null) {
    recordNote.textContent = state.platform === "win32"
      ? "Windows: ffmpeg gdigrab captures the desktop."
      : "Linux: captures the Xvfb display the QA run uses (:77–:81).";
  } else {
    recordNote.textContent = `Recording unavailable: ${state.recordSupported}`;
    toggle.disabled = true;
  }

  $("recordings-list").textContent = state.recordings.length ? state.recordings.join(", ") : "(none yet)";
  renderQueueCheck(state.queueCheck);
  renderQueue(state.queue);
  $("results-log").textContent = state.resultsLog;
  renderImprovements(state.improvements, state.loopSteps, state.runs);

  ($("btn-full") as HTMLButtonElement).addEventListener("click", () => void startRun("full"));
  ($("btn-prompt") as HTMLButtonElement).addEventListener("click", () => void startRun("prompt"));
  ($("btn-cancel") as HTMLButtonElement).addEventListener("click", async () => {
    if (currentRunId) await api.cancelQA(currentRunId);
  });
  ($("btn-queue-check") as HTMLButtonElement).addEventListener("click", async () => {
    renderQueueCheck(await api.refreshQueueCheck());
  });
  ($("btn-save-settings") as HTMLButtonElement).addEventListener("click", async () => {
    try {
      state = await api.saveSettings({ sanremesDir: ($("set-sanremes") as HTMLInputElement).value.trim() || undefined });
      $("settings-msg").textContent = "Saved.";
      $("env-line").innerHTML =
        `Repo: <code>${esc(state.repoRoot)}</code> · SanRemes checkout: <code>${esc(state.sanremesDir)}</code> · ` +
        `Platform: ${esc(state.platform)} · ffmpeg: ${state.ffmpeg ? "yes" : "no"} · Xvfb: ${state.xvfb ? "yes" : "no"}`;
    } catch (e) {
      $("settings-msg").textContent = `Save failed: ${e instanceof Error ? e.message : String(e)}`;
    }
  });
  ($("btn-pick-repo") as HTMLButtonElement).addEventListener("click", async () => {
    const next = await api.pickRepoRoot();
    if (next) {
      state = next;
      $("settings-msg").textContent = "Repo folder updated — reloading state.";
      await boot();
    }
  });
}

void boot();
