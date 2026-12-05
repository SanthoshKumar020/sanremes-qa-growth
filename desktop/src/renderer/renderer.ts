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
interface DepCheck {
  name: string; ok: boolean; detail: string;
  installHint: string; unlocks: string;
}
interface ShowcaseAccount {
  platform: string; handle: string; display: string; status: string;
  configured: boolean; ready: boolean; readyReason: string;
}
interface ShowcaseScenario {
  id: string; title: string; queue: string | null; channels: string[];
  format: string; duration_target_seconds: number | null; hook: string;
}
interface ShowcaseClip {
  file: string; scenario: string; title: string; width: number;
  height: number; duration_seconds: number; approved: boolean;
  posted: Record<string, { id: string; url: string | null; at: string }>;
  manifestFile: string;
}
interface ShowcaseState {
  available: boolean; unavailableReason: string | null;
  scenarios: ShowcaseScenario[]; accounts: ShowcaseAccount[];
  clips: ShowcaseClip[];
  record: { obs_reachable: boolean; recording: boolean; scenario: string; started_at: string } | null;
  recordError: string | null;
}
interface AppState {
  repoRoot: string; sanremesDir: string; platform: string;
  ffmpeg: boolean; xvfb: boolean; recordSupported: string | null;
  deps: DepCheck[];
  queue: QueuePost[]; queueError: string | null;
  queueCheck: { pass: boolean; output: string };
  resultsLog: string; improvements: ImproveItem[]; loopSteps: LoopStep[];
  runs: ImproveRun[]; recordings: string[];
  showcase: ShowcaseState;
}
interface SaveSettingsResult {
  settings: { repoRoot?: string; sanremesDir?: string };
  state: AppState | null;
}
interface QAGrowthAPI {
  getState: () => Promise<AppState>;
  getDeps: () => Promise<DepCheck[]>;
  getSettings: () => Promise<{ repoRoot?: string; sanremesDir?: string }>;
  runQA: (kind: "full" | "prompt", record: boolean) => Promise<{ runId: string } | { error: string }>;
  cancelQA: (runId: string) => Promise<boolean>;
  queueApprove: (index: number) => Promise<QueuePost[]>;
  queueReject: (index: number) => Promise<QueuePost[]>;
  refreshQueueCheck: () => Promise<{ pass: boolean; output: string }>;
  getResultsLog: () => Promise<string>;
  saveImproveRun: (run: { item: number; branch: string; verification: string; notes: string; checklist: { step: string; done: boolean }[] }) => Promise<ImproveRun>;
  saveSettings: (s: { repoRoot?: string; sanremesDir?: string }) => Promise<SaveSettingsResult>;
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
  let res: { runId: string } | { error: string };
  try {
    res = await api.runQA(kind, record);
  } catch (e) {
    $("qa-warn").innerHTML = `<div class="error-box">${esc(e instanceof Error ? e.message : String(e))}</div>`;
    return;
  }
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

api.onCloneProgress((ev) => {
  const el = document.getElementById("clone-status");
  if (el) el.textContent = ev.text;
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
// Showcase section — record, render, approve, post.
// Posting is a separate explicit action, gated on approval + a configured
// account inside showcase/post/post.mjs; the app only surfaces that gate.
// ---------------------------------------------------------------------------

function showcaseLog(text: string): void {
  $("showcase-log").textContent = text;
}

function renderShowcase(s: ShowcaseState): void {
  const statusEl = $("showcase-status");
  if (!s.available) {
    statusEl.innerHTML = `<div class="warn">Showcase unavailable: ${esc(s.unavailableReason ?? "unknown reason")}</div>`;
    $("showcase-scenarios").innerHTML = "";
    $("showcase-clips").innerHTML = "";
    return;
  }
  const rec = s.record;
  const recLine = rec
    ? rec.recording
      ? `<span class="badge running">recording: ${esc(rec.scenario)} since ${esc(rec.started_at)}</span>`
      : rec.obs_reachable
        ? `<span class="badge idle">OBS reachable — not recording</span>`
        : `<span class="badge fail">OBS not reachable</span>`
    : s.recordError
      ? `<span class="badge fail">record unavailable</span> ${esc(s.recordError)}`
      : `<span class="badge idle">record status unknown</span>`;
  const accountsLine = s.accounts.length
    ? s.accounts.map((a) => `${esc(a.display)} ${a.ready ? "✓ ready" : "✗ " + esc(a.status)}`).join(" · ")
    : "No accounts configured.";
  statusEl.innerHTML = `<p>${recLine}</p><p class="muted">Accounts: ${accountsLine}</p>`;

  const recordings = state ? state.recordings : [];
  const scenEl = $("showcase-scenarios");
  scenEl.innerHTML = s.scenarios.length
    ? s.scenarios.map((sc) => {
        const opts = recordings
          .filter((r) => r.toLowerCase().includes(sc.id))
          .map((r) => `<option value="${esc(r)}">${esc(r.split("/").pop() ?? r)}</option>`)
          .join("");
        const isRecording = rec?.recording === true && rec.scenario === sc.id;
        const renderDisabled = sc.format !== "video" || opts === "";
        return `<div style="margin-bottom:10px">
          <b>${esc(sc.title)}</b> <span class="muted">[${esc(sc.format)} · ${esc(sc.channels.join(", "))} · ${esc(sc.queue ?? "")}]</span><br>
          <span class="muted">${esc(sc.hook)}</span><br>
          ${sc.format === "video" ? `<label class="muted">Raw take: </label><select id="showcase-input-${esc(sc.id)}">${opts || `<option value="">(no recording for this scenario yet)</option>`}</select> ` : `<span class="muted">Carousel — assemble the PDF from screenshots; no clip to render.</span> `}
          <button data-record-start="${esc(sc.id)}" ${rec?.recording ? "disabled" : ""}>${isRecording ? "Recording…" : "Start recording"}</button>
          <button data-record-stop="${esc(sc.id)}" ${isRecording ? "" : "disabled"}>Stop recording</button>
          ${sc.format === "video" ? `<button data-render="${esc(sc.id)}" ${renderDisabled ? "disabled" : ""}>Render vertical clip</button>` : ""}
        </div>`;
      }).join("")
    : `<p class="muted">No scenarios found in showcase/scenarios/.</p>`;
  scenEl.querySelectorAll("[data-record-start]").forEach((b) =>
    b.addEventListener("click", async () => {
      const id = (b as HTMLElement).dataset.recordStart ?? "";
      showcaseLog(`Starting recording: ${id}…`);
      try {
        const r = await api.showcaseRecordStart(id);
        showcaseLog(r.output);
        renderShowcase(r.state);
      } catch (e) {
        showcaseLog(`Record start failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    })
  );
  scenEl.querySelectorAll("[data-record-stop]").forEach((b) =>
    b.addEventListener("click", async () => {
      showcaseLog("Stopping recording…");
      try {
        const r = await api.showcaseRecordStop();
        showcaseLog(r.output);
        renderShowcase(r.state);
        const fresh = await api.getState();
        state = fresh;
        $("recordings-list").textContent = fresh.recordings.length ? fresh.recordings.join(", ") : "(none yet)";
      } catch (e) {
        showcaseLog(`Record stop failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    })
  );
  scenEl.querySelectorAll("[data-render]").forEach((b) =>
    b.addEventListener("click", async () => {
      const id = (b as HTMLElement).dataset.render ?? "";
      const sel = document.getElementById(`showcase-input-${id}`) as HTMLSelectElement | null;
      const input = sel?.value ?? "";
      if (!input) {
        showcaseLog("Render needs a raw take — record the scenario first.");
        return;
      }
      showcaseLog(`Rendering ${id} from ${input}… (ffmpeg, may take a minute)`);
      try {
        const r = await api.showcaseRender(id, input);
        showcaseLog(r.output);
        const fresh = await api.getShowcaseState();
        renderShowcase(fresh);
      } catch (e) {
        showcaseLog(`Render failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    })
  );

  const clipsEl = $("showcase-clips");
  clipsEl.innerHTML = s.clips.length
    ? s.clips.map((c) => {
        const posted = Object.entries(c.posted)
          .map(([p, v]) => `${esc(p)}: ${esc(v.url ?? v.id)}`)
          .join(", ");
        const channels = (s.scenarios.find((x) => x.id === c.scenario)?.channels ?? [])
          .filter((p) => p !== "x" && p !== "reddit");
        return `<div style="margin-bottom:10px">
          <b>${esc(c.title)}</b> <span class="muted">${c.width}x${c.height} · ${c.duration_seconds}s · ${esc(c.file.split("/").pop() ?? c.file)}</span><br>
          ${c.approved ? `<span class="badge pass">approved</span>` : `<span class="badge idle">not approved</span>`}
          ${posted ? `<span class="muted">Posted: ${posted}</span>` : ""}
          <button class="approve" data-approve-clip="${esc(c.manifestFile)}" ${c.approved ? "disabled" : ""}>Approve</button>
          ${channels.map((p) => `<button data-post="${esc(p)}" data-post-file="${esc(c.file)}" ${c.approved ? "" : "disabled"}>Post to ${esc(p)}</button>`).join(" ")}
        </div>`;
      }).join("")
    : `<p class="muted">No rendered clips yet. Record a scenario, then render it.</p>`;
  clipsEl.querySelectorAll("[data-approve-clip]").forEach((b) =>
    b.addEventListener("click", async () => {
      try {
        const clips = await api.showcaseApprove((b as HTMLElement).dataset.approveClip ?? "");
        const fresh = await api.getShowcaseState();
        renderShowcase({ ...fresh, clips });
        showcaseLog("Approved. The clip can now be posted (account must be configured).");
      } catch (e) {
        showcaseLog(`Approve failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    })
  );
  clipsEl.querySelectorAll("[data-post]").forEach((b) =>
    b.addEventListener("click", async () => {
      const platform = (b as HTMLElement).dataset.post ?? "";
      const file = (b as HTMLElement).dataset.postFile ?? "";
      showcaseLog(`Checking ${platform}…`);
      try {
        const check = await api.showcasePostCheck(platform, file);
        if (!check.ok) {
          showcaseLog(`Cannot post to ${platform}: ${check.reason}`);
          return;
        }
        showcaseLog(`Posting to ${platform}…`);
        const r = await api.showcasePost(platform, file);
        showcaseLog(r.output);
        const fresh = await api.getShowcaseState();
        renderShowcase(fresh);
      } catch (e) {
        showcaseLog(`Post failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    })
  );
}

// ---------------------------------------------------------------------------
// Setup panel + dashboard
// ---------------------------------------------------------------------------

function renderDeps(deps: DepCheck[], container: HTMLElement): void {
  container.innerHTML = deps
    .map((d) => {
      const mark = d.ok ? "✓" : "✗";
      const cls = d.ok ? "pass" : "fail";
      const hint = d.ok ? "" : ` — install: <code>${esc(d.installHint)}</code>`;
      return `<div data-dep-row="${esc(d.name)}" style="padding:3px 0"><span class="badge ${cls}">${mark} ${esc(d.name)}</span> ${esc(d.detail)} · unlocks ${esc(d.unlocks)}${hint}</div>`;
    })
    .join("");
}

function dashboardSections(): HTMLElement[] {
  return ["qa", "marketing", "improvements", "showcase"].map(
    (name) => document.querySelector(`section[data-section="${name}"]`) as HTMLElement
  );
}

function showSetup(deps: DepCheck[], errorText: string): void {
  dashboardSections().forEach((s) => { s.hidden = true; });
  const panel = $("setup-panel");
  panel.hidden = false;
  const err = $("setup-error");
  err.style.display = "";
  err.textContent = errorText;
  renderDeps(deps, $("dep-list"));
  $("env-line").textContent = "Setup needed — the sanremes-qa-growth repo was not found.";
}

function renderDashboard(s: AppState): void {
  state = s;
  $("env-line").innerHTML =
    `Repo: <code>${esc(s.repoRoot)}</code> · SanRemes checkout: <code>${esc(s.sanremesDir)}</code> · ` +
    `Platform: ${esc(s.platform)} · ffmpeg: ${s.ffmpeg ? "yes" : "no"} · Xvfb: ${s.xvfb ? "yes" : "no"}`;
  ($("set-repo") as HTMLInputElement).value = s.repoRoot;
  ($("set-sanremes") as HTMLInputElement).value = s.sanremesDir;

  const deps = s.deps;
  const missing = deps.filter((d) => !d.ok);
  $("dep-summary").textContent = deps.length
    ? `System checks: ${deps.map((d) => `${d.name} ${d.ok ? "✓" : "✗"}`).join(" · ")}${missing.length ? ` — missing: ${missing.map((d) => d.name).join(", ")}` : ""}`
    : "";
  const bash = deps.find((d) => d.name === "bash");
  const pnpm = deps.find((d) => d.name === "pnpm");
  const node = deps.find((d) => d.name === "node");
  const bashOk = bash ? bash.ok : true;
  const pnpmOk = pnpm ? pnpm.ok : true;
  const nodeOk = node ? node.ok : true;
  ($("btn-full") as HTMLButtonElement).disabled = !bashOk || !pnpmOk;
  ($("btn-prompt") as HTMLButtonElement).disabled = !bashOk || !pnpmOk;
  ($("btn-queue-check") as HTMLButtonElement).disabled = !nodeOk;
  if (!bashOk) {
    $("qa-warn").innerHTML = `<div class="warn">QA runs need bash on PATH. ${esc(bash?.installHint ?? "")}</div>`;
  } else if (!pnpmOk) {
    $("qa-warn").innerHTML = `<div class="warn">QA runs need pnpm on PATH. ${esc(pnpm?.installHint ?? "")}</div>`;
  }
  if (!nodeOk) {
    $("queue-check-line").textContent = `Queue check needs node on PATH. ${node?.installHint ?? ""}`;
  }

  const recordNote = $("record-note");
  const toggle = $("record-toggle") as HTMLInputElement;
  if (s.recordSupported === null) {
    recordNote.textContent = s.platform === "win32"
      ? "Windows: ffmpeg gdigrab captures the desktop."
      : "Linux: captures the Xvfb display the QA run uses (:77–:81).";
    toggle.disabled = false;
  } else {
    recordNote.textContent = `Recording unavailable: ${s.recordSupported}`;
    toggle.disabled = true;
  }

  $("recordings-list").textContent = s.recordings.length ? s.recordings.join(", ") : "(none yet)";
  $("queue-error").innerHTML = s.queueError
    ? `<div class="error-box">${esc(s.queueError)}</div>`
    : "";
  renderQueueCheck(s.queueCheck);
  renderQueue(s.queue);
  $("results-log").textContent = s.resultsLog;
  renderImprovements(s.improvements, s.loopSteps, s.runs);
  renderShowcase(s.showcase);
}

function showDashboard(s: AppState): void {
  $("setup-panel").hidden = true;
  dashboardSections().forEach((x) => { x.hidden = false; });
  renderDashboard(s);
}

async function pickRepo(): Promise<void> {
  $("settings-msg").textContent = "";
  try {
    const next = await api.pickRepoRoot();
    if (next) {
      $("settings-msg").textContent = "Repo folder updated.";
      showDashboard(next);
    }
  } catch (e) {
    $("settings-msg").textContent = `Pick failed: ${e instanceof Error ? e.message : String(e)}`;
  }
}

async function pickSanremes(): Promise<void> {
  $("settings-msg").textContent = "";
  try {
    const dir = await api.pickSanremesDir();
    if (dir) {
      ($("set-sanremes") as HTMLInputElement).value = dir;
      $("settings-msg").textContent = "SanRemes checkout saved.";
      if (state) {
        state.sanremesDir = dir;
        $("env-line").innerHTML =
          `Repo: <code>${esc(state.repoRoot)}</code> · SanRemes checkout: <code>${esc(state.sanremesDir)}</code> · ` +
          `Platform: ${esc(state.platform)} · ffmpeg: ${state.ffmpeg ? "yes" : "no"} · Xvfb: ${state.xvfb ? "yes" : "no"}`;
      }
    }
  } catch (e) {
    $("settings-msg").textContent = `Pick failed: ${e instanceof Error ? e.message : String(e)}`;
  }
}

async function saveSettings(): Promise<void> {
  const repoRoot = ($("set-repo") as HTMLInputElement).value.trim() || undefined;
  const sanremesDir = ($("set-sanremes") as HTMLInputElement).value.trim() || undefined;
  try {
    const res = await api.saveSettings({ repoRoot, sanremesDir });
    if (res.state) {
      $("settings-msg").textContent = "Saved.";
      showDashboard(res.state);
    } else {
      $("settings-msg").textContent = "Saved. Repo still not found — Clone it above or Choose a repo folder.";
    }
  } catch (e) {
    $("settings-msg").textContent = `Save failed: ${e instanceof Error ? e.message : String(e)}`;
  }
}

async function doClone(parentDir?: string): Promise<void> {
  const btn = $("btn-clone") as HTMLButtonElement;
  const parentBtn = $("btn-clone-parent") as HTMLButtonElement;
  btn.disabled = true;
  parentBtn.disabled = true;
  $("clone-status").textContent = "Cloning…";
  try {
    const next = await api.cloneRepo(parentDir);
    $("clone-status").textContent = "Clone complete.";
    showDashboard(next);
  } catch (e) {
    $("clone-status").textContent = `Clone failed: ${e instanceof Error ? e.message : String(e)}`;
  } finally {
    btn.disabled = false;
    parentBtn.disabled = false;
  }
}

async function doCloneParent(): Promise<void> {
  try {
    const parent = await api.pickCloneParent();
    if (parent) await doClone(parent);
  } catch (e) {
    $("clone-status").textContent = `Pick failed: ${e instanceof Error ? e.message : String(e)}`;
  }
}

// ---------------------------------------------------------------------------
// Boot — wire EVERYTHING first, then load state.
// The old boot returned early when state failed to load, so on a fresh
// install no button had a handler at all — the headline bug. Nothing here
// depends on state being loaded to be clickable.
// ---------------------------------------------------------------------------

async function boot(): Promise<void> {
  ($("btn-full") as HTMLButtonElement).addEventListener("click", () => void startRun("full"));
  ($("btn-prompt") as HTMLButtonElement).addEventListener("click", () => void startRun("prompt"));
  ($("btn-cancel") as HTMLButtonElement).addEventListener("click", async () => {
    if (currentRunId) await api.cancelQA(currentRunId);
  });
  ($("btn-queue-check") as HTMLButtonElement).addEventListener("click", async () => {
    try {
      renderQueueCheck(await api.refreshQueueCheck());
    } catch (e) {
      $("queue-check-line").textContent = `Queue check failed: ${e instanceof Error ? e.message : String(e)}`;
    }
  });
  ($("btn-save-settings") as HTMLButtonElement).addEventListener("click", () => void saveSettings());
  ($("btn-pick-repo") as HTMLButtonElement).addEventListener("click", () => void pickRepo());
  ($("btn-pick-repo-setup") as HTMLButtonElement).addEventListener("click", () => void pickRepo());
  ($("btn-pick-sanremes") as HTMLButtonElement).addEventListener("click", () => void pickSanremes());
  ($("btn-clone") as HTMLButtonElement).addEventListener("click", () => void doClone());
  ($("btn-clone-parent") as HTMLButtonElement).addEventListener("click", () => void doCloneParent());

  // Prefill the settings fields from saved settings even with no repo.
  try {
    const saved = await api.getSettings();
    if (saved.repoRoot) ($("set-repo") as HTMLInputElement).value = saved.repoRoot;
    if (saved.sanremesDir) ($("set-sanremes") as HTMLInputElement).value = saved.sanremesDir;
  } catch {
    /* no saved settings */
  }

  let deps: DepCheck[] = [];
  try {
    deps = await api.getDeps();
  } catch {
    deps = [];
  }

  try {
    const s = await api.getState();
    showDashboard(s);
  } catch (e) {
    showSetup(deps, e instanceof Error ? e.message : String(e));
  }
}

void boot();
