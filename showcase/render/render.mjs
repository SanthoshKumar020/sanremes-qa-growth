// Showcase render — turns a raw screen recording + a scenario into a
// finished vertical clip (1080x1920, H.264, faststart) with burned-in
// captions and optional Piper/Kokoro narration.
//
//   node showcase/render/render.mjs --scenario resume-bot \
//     --input showcase/raw/resume-bot-2026-12-07.mp4 \
//     --out showcase/out [--fit crop|pad] [--captions scenario|auto|<file.srt>]
//     [--tts piper|kokoro|none] [--no-tts]
//
// Rules (from the research):
// - ffmpeg only, scripted. No CapCut anywhere (no CLI/API, auto-captions
//   are Pro, free exports are watermarked).
// - Captions matter more than voice: most viewers watch muted. Default
//   captions come from the scenario file (deterministic); --captions auto
//   runs faster-whisper (small.en/medium.en only — see captions.sh) when it
//   is installed, and falls back to the scenario lines when it is not.
// - Narration is optional. Piper (GPL, CPU) is the first choice; Kokoro-82M
//   (Apache) second. If neither is installed the clip renders without an
//   audio track and says so in the manifest — never a failure.
// - Output is NEVER posted by this step. The manifest it writes carries
//   approved: false; posting is a separate explicit step (post.mjs) that
//   refuses unapproved clips.
import * as fs from "node:fs";
import * as path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseYaml } from "../lib/yaml.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOWCASE = path.join(HERE, "..");

function fail(msg, code = 1) {
  console.error(`ERROR: ${msg}`);
  process.exit(code);
}

function parseArgs(argv) {
  const o = { fit: "crop", captions: "scenario", tts: "piper" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i] ?? fail(`missing value for ${a}`);
    if (a === "--scenario") o.scenario = next();
    else if (a === "--input") o.input = next();
    else if (a === "--out") o.out = next();
    else if (a === "--fit") o.fit = next();
    else if (a === "--captions") o.captions = next();
    else if (a === "--tts") o.tts = next();
    else if (a === "--no-tts") o.tts = "none";
    else fail(`unknown argument: ${a}\nusage: render.mjs --scenario <id> --input <mp4> --out <dir> [--fit crop|pad] [--captions scenario|auto|<file.srt>] [--tts piper|kokoro|none]`);
  }
  if (!o.scenario || !o.input || !o.out) {
    fail("usage: render.mjs --scenario <id> --input <mp4> --out <dir> [--fit crop|pad] [--captions scenario|auto|<file.srt>] [--tts piper|kokoro|none]");
  }
  if (!["crop", "pad"].includes(o.fit)) fail(`--fit must be crop or pad, got: ${o.fit}`);
  if (!["piper", "kokoro", "none"].includes(o.tts)) fail(`--tts must be piper, kokoro or none, got: ${o.tts}`);
  return o;
}

function loadScenario(idOrPath) {
  const p = idOrPath.endsWith(".yaml")
    ? path.resolve(idOrPath)
    : path.join(SHOWCASE, "scenarios", `${idOrPath}.yaml`);
  if (!fs.existsSync(p)) fail(`no scenario file: ${p}`);
  const s = parseYaml(fs.readFileSync(p, "utf8"), path.basename(p));
  if (!s.id || !s.title) fail(`${p}: scenario needs "id" and "title"`);
  return { ...s, _path: p };
}

function ffprobe(file) {
  const r = spawnSync("ffprobe", ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", file], { encoding: "utf8" });
  if (r.status !== 0) fail(`ffprobe failed on ${file} — is it a readable video file?`, 2);
  const j = JSON.parse(r.stdout);
  const v = (j.streams ?? []).find((s) => s.codec_type === "video");
  if (!v) fail(`${file} has no video stream`, 2);
  return { width: v.width, height: v.height, duration: Number(j.format?.duration ?? v.duration ?? 0) };
}

/** Seconds -> ASS time H:MM:SS.cc */
function assTime(sec) {
  const cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}

function assEscape(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/{/g, "\\{").replace(/}/g, "\\}");
}

/** Build an .ass caption file from the scenario's caption lines. */
function buildAss(scenario, outFile) {
  const lines = Array.isArray(scenario.captions) ? scenario.captions : [];
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,DejaVu Sans,64,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,2,0,2,40,40,120,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const body = lines
    .map((c) => `Dialogue: 0,${assTime(c.at ?? 0)},${assTime(c.until ?? (c.at ?? 0) + 3)},Default,,0,0,0,,${assEscape(c.text ?? "")}`)
    .join("\n");
  fs.writeFileSync(outFile, `${head}${body}\n`);
  return outFile;
}

/** ffmpeg filter paths need forward slashes and escaped ':' and "'". */
function escapeFilterPath(p) {
  return p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    console.log(`$ ${cmd} ${args.join(" ")}`);
    const child = spawn(cmd, args, { stdio: ["ignore", "inherit", "inherit"] });
    child.once("error", (e) => reject(new Error(`${cmd} could not start: ${e.message}`)));
    child.once("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited with code ${code}`))));
  });
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  for (const tool of ["ffmpeg", "ffprobe"]) {
    const r = spawnSync(tool, ["-version"], { stdio: "ignore" });
    if (r.error || r.status !== 0) fail(`${tool} is not on PATH — install ffmpeg first (Windows: winget install ffmpeg).`, 2);
  }
  const scenario = loadScenario(o.scenario);
  if (scenario.format !== "video") {
    fail(`scenario ${scenario.id} is a ${scenario.format}, not a video — it has no clip to render. (Carousel scenarios are assembled from screenshots; see showcase/README.md.)`);
  }
  const input = path.resolve(o.input);
  if (!fs.existsSync(input)) fail(`no such input file: ${input}`);
  const info = ffprobe(input);
  console.log(`Input: ${info.width}x${info.height}, ${info.duration.toFixed(1)}s`);

  const outDir = path.resolve(o.out);
  fs.mkdirSync(outDir, { recursive: true });
  const base = `${scenario.id}-${new Date().toISOString().slice(0, 10)}`;
  const outFile = path.join(outDir, `${base}.mp4`);
  const assFile = path.join(outDir, `${base}.ass`);
  const srtFile = path.join(outDir, `${base}.srt`);

  // --- Captions ---
  let captionSource = "scenario";
  let captionFilter = null;
  if (o.captions === "scenario") {
    buildAss(scenario, assFile);
    captionFilter = `ass='${escapeFilterPath(assFile)}'`;
  } else if (o.captions === "auto") {
    const cap = spawnSync("bash", [path.join(HERE, "captions.sh"), input, "--out", srtFile], { encoding: "utf8" });
    if (cap.status === 0 && fs.existsSync(srtFile)) {
      captionSource = "faster-whisper";
      // SRT font sizing: libass renders ~4x the FontSize value on a
      // 1080x1920 frame (measured on this project), so 16 lands ~64px.
      captionFilter = `subtitles='${escapeFilterPath(srtFile)}':force_style='FontName=DejaVu Sans,FontSize=16,Bold=1,PrimaryColour=&HFFFFFF,OutlineColour=&H000000,BorderStyle=1,Outline=2,MarginV=120'`;
    } else {
      console.log(`Note: faster-whisper captions unavailable (${(cap.stderr ?? "").trim().split("\n")[0] ?? "not installed"}) — falling back to the scenario caption lines.`);
      buildAss(scenario, assFile);
      captionFilter = `ass='${escapeFilterPath(assFile)}'`;
    }
  } else {
    const given = path.resolve(o.captions);
    if (!fs.existsSync(given)) fail(`no such caption file: ${given}`);
    fs.copyFileSync(given, srtFile);
    captionSource = "srt";
    captionFilter = `subtitles='${escapeFilterPath(srtFile)}':force_style='FontName=DejaVu Sans,FontSize=16,Bold=1,PrimaryColour=&HFFFFFF,OutlineColour=&H000000,BorderStyle=1,Outline=2,MarginV=120'`;
  }

  // --- Video filter: vertical 1080x1920 ---
  let vf;
  if (o.fit === "crop") {
    vf = `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,${captionFilter}[v]`;
  } else {
    vf = `[0:v]split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=40[bg];[b]scale=1080:1920:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,${captionFilter}[v]`;
  }

  // --- Narration (optional, never fatal) ---
  let narrationFile = null;
  let ttsUsed = null;
  const narration = typeof scenario.narration === "string" ? scenario.narration.trim() : "";
  if (narration && o.tts !== "none") {
    const wav = path.join(outDir, `${base}-narration.wav`);
    const textFile = path.join(outDir, `${base}-narration.txt`);
    fs.writeFileSync(textFile, narration);
    if (o.tts === "piper") {
      const voice = process.env.PIPER_VOICE ?? "";
      const args = voice ? ["--model", voice, "--output_file", wav] : ["--output_file", wav];
      const r = spawnSync("piper", args, { input: narration, encoding: "utf8" });
      if (r.status === 0 && fs.existsSync(wav)) {
        narrationFile = wav;
        ttsUsed = "piper";
      } else {
        console.log("Note: Piper narration unavailable (piper not installed, or PIPER_VOICE voice model not found) — rendering without an audio track. Captions carry the message.");
      }
    } else {
      const cmd = process.env.KOKORO_CMD ?? "kokoro-tts";
      const r = spawnSync(cmd, ["--output", wav], { input: narration, encoding: "utf8" });
      if (r.status === 0 && fs.existsSync(wav)) {
        narrationFile = wav;
        ttsUsed = "kokoro";
      } else {
        console.log(`Note: Kokoro narration unavailable (${cmd} failed or is not installed) — rendering without an audio track. Captions carry the message.`);
      }
    }
  }

  // --- Encode ---
  const trim = scenario.trim ?? {};
  const args = [];
  if (typeof trim.start === "number" && trim.start > 0) args.push("-ss", String(trim.start));
  if (typeof trim.end === "number" && trim.end > 0) args.push("-to", String(trim.end));
  args.push("-i", input);
  if (narrationFile) args.push("-i", narrationFile);
  args.push("-filter_complex", vf);
  args.push("-map", "[v]");
  if (narrationFile) args.push("-map", "1:a", "-c:a", "aac", "-shortest");
  else args.push("-an");
  args.push("-c:v", "libx264", "-crf", "23", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-y", outFile);
  await run("ffmpeg", args);

  const outInfo = ffprobe(outFile);
  const manifest = {
    scenario: scenario.id,
    title: scenario.title,
    input,
    output: outFile,
    width: outInfo.width,
    height: outInfo.height,
    duration_seconds: Number(outInfo.duration.toFixed(2)),
    fit: o.fit,
    captions: { source: captionSource, file: captionSource === "scenario" ? assFile : srtFile },
    tts: { used: ttsUsed, engine: ttsUsed },
    public_url: null,
    approved: false,
    created_at: new Date().toISOString(),
  };
  const manifestFile = path.join(outDir, `${base}.manifest.json`);
  fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Rendered: ${outFile} (${outInfo.width}x${outInfo.height}, ${outInfo.duration.toFixed(1)}s)`);
  console.log(`Manifest: ${manifestFile} — approved: false (approve in the app before posting)`);
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
