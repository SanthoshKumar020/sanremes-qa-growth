// Unit tests for the Windows bash resolver (v0.1.4).
// Run: pnpm test  (builds first, then node --test on this file).
// No Electron here: the tests import the compiled dist/lib.js, which is
// plain CommonJS. The resolver is driven with injected `exists` /
// `platform` / `env` so it runs on Linux; the real Windows behaviour is
// the user's laptop check — Git Bash must win over WSL's bash.exe.
import test from "node:test";
import assert from "node:assert/strict";
import lib from "../dist/lib.js";

const { resolveBash } = lib;

const WIN_ENV = {
  ProgramFiles: "C:\\Program Files",
  "ProgramFiles(x86)": "C:\\Program Files (x86)",
  LOCALAPPDATA: "C:\\Users\\ELCOT\\AppData\\Local",
};

test("resolveBash prefers Git Bash in Program Files", () => {
  const exists = (p) => p === "C:\\Program Files\\Git\\bin\\bash.exe";
  assert.equal(resolveBash(exists, "win32", WIN_ENV), "C:\\Program Files\\Git\\bin\\bash.exe");
});

test("resolveBash falls through candidates in order", () => {
  const exists = (p) => p === "C:\\Users\\ELCOT\\AppData\\Local\\Programs\\Git\\bin\\bash.exe";
  assert.equal(
    resolveBash(exists, "win32", WIN_ENV),
    "C:\\Users\\ELCOT\\AppData\\Local\\Programs\\Git\\bin\\bash.exe"
  );
});

test("resolveBash falls back to MSYS2 when no Git Bash exists", () => {
  const exists = (p) => p === "C:\\msys64\\ucrt64\\bin\\bash.exe";
  assert.equal(resolveBash(exists, "win32", WIN_ENV), "C:\\msys64\\ucrt64\\bin\\bash.exe");
});

test("resolveBash returns bare bash when nothing is installed", () => {
  assert.equal(resolveBash(() => false, "win32", WIN_ENV), "bash");
});

test("resolveBash returns bare bash off Windows", () => {
  const exists = (p) => p === "C:\\Program Files\\Git\\bin\\bash.exe";
  assert.equal(resolveBash(exists, "linux", WIN_ENV), "bash");
  assert.equal(resolveBash(exists, "darwin", WIN_ENV), "bash");
});
