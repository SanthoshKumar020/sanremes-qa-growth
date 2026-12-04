// scripts/start.cjs — launch the desktop app the way `pnpm start` should.
//
// Root (this dev VM, some CI runners) cannot launch Chromium's sandbox:
// Electron dies before any app code runs with "Running as root without
// --no-sandbox is not supported". The flag has to be on the Electron
// command line itself — setting it from main-process code is too late.
// So this launcher appends --no-sandbox only when running as root;
// normal users (including the packaged Windows app) keep the sandbox.
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const electron = require("electron");
const args = ["."];
if (typeof process.getuid === "function" && process.getuid() === 0) {
  args.push("--no-sandbox");
}
const result = spawnSync(electron, args, {
  cwd: path.join(__dirname, ".."),
  stdio: "inherit",
  env: process.env,
});
process.exit(result.status ?? 1);
