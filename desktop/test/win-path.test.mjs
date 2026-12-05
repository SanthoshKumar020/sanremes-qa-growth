// Unit tests for the Windows -> bash path conversion (v0.1.3).
// Run: pnpm test  (builds first, then node --test on this file).
// No Electron here: the tests import the compiled dist/lib.js, which is
// plain CommonJS. The Windows spawn path itself is verified by these tests
// plus the user's laptop check — the Linux smokes run the same runQA code
// with POSIX inputs, where the converter is a pass-through.
import test from "node:test";
import assert from "node:assert/strict";
import lib from "../dist/lib.js";

const { toBashPath, qaBashSpawn } = lib;

test("toBashPath converts the exact path from the user's v0.1.2 failure", () => {
  assert.equal(
    toBashPath("C:\\Users\\ELCOT\\sanremes-qa-growth\\qa\\run-prompt-test.sh"),
    "/c/Users/ELCOT/sanremes-qa-growth/qa/run-prompt-test.sh"
  );
  assert.equal(
    toBashPath("C:\\Users\\ELCOT\\workspace\\sanremes-v0137"),
    "/c/Users/ELCOT/workspace/sanremes-v0137"
  );
});

test("toBashPath handles drive letters and separators", () => {
  assert.equal(toBashPath("D:\\Data\\My Folder\\file.txt"), "/d/Data/My Folder/file.txt");
  assert.equal(toBashPath("C:/Users/ELCOT/foo"), "/c/Users/ELCOT/foo");
  assert.equal(toBashPath("c:\\foo\\bar"), "/c/foo/bar");
  assert.equal(toBashPath("C:\\"), "/c/");
  assert.equal(toBashPath("C:\\Users\\ELCOT\\"), "/c/Users/ELCOT/");
  assert.equal(toBashPath("C:\\Users/ELCOT\\mixed/path"), "/c/Users/ELCOT/mixed/path");
});

test("toBashPath passes POSIX and relative paths through unchanged", () => {
  assert.equal(toBashPath("/c/Users/ELCOT/foo"), "/c/Users/ELCOT/foo");
  assert.equal(toBashPath("/home/user/x"), "/home/user/x");
  assert.equal(toBashPath("qa/run-all.sh"), "qa/run-all.sh");
  assert.equal(toBashPath("qa\\run-all.sh"), "qa/run-all.sh");
  assert.equal(toBashPath(""), "");
});

test("toBashPath handles UNC and extended-length prefixes", () => {
  assert.equal(toBashPath("\\\\server\\share\\dir"), "//server/share/dir");
  assert.equal(toBashPath("\\\\?\\C:\\foo\\bar"), "/c/foo/bar");
});

test("toBashPath refuses drive-relative paths instead of changing them", () => {
  assert.throws(() => toBashPath("C:foo"), /Cannot convert drive-relative path/);
});

test("qaBashSpawn returns POSIX script path and SANREMES_DIR for Windows inputs", () => {
  const out = qaBashSpawn(
    "C:\\Users\\ELCOT\\sanremes-qa-growth",
    "run-prompt-test.sh",
    "C:\\Users\\ELCOT\\workspace\\sanremes-v0137"
  );
  assert.equal(out.scriptPath, "/c/Users/ELCOT/sanremes-qa-growth/qa/run-prompt-test.sh");
  assert.equal(out.sanremesDir, "/c/Users/ELCOT/workspace/sanremes-v0137");
  assert.ok(!out.scriptPath.includes("\\"), "no backslash may reach bash");
  assert.ok(!out.sanremesDir.includes("\\"), "no backslash may reach bash");
});

test("qaBashSpawn passes POSIX inputs through unchanged", () => {
  const out = qaBashSpawn("/home/u/sanremes-qa-growth", "run-all.sh", "/home/u/workspace/sanremes-v0137");
  assert.equal(out.scriptPath, "/home/u/sanremes-qa-growth/qa/run-all.sh");
  assert.equal(out.sanremesDir, "/home/u/workspace/sanremes-v0137");
});
