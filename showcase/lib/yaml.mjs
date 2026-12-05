// Minimal YAML subset parser — only what showcase/*.yaml files use.
// Supported: nested maps by indentation, "- " lists (scalars and maps),
// plain / single-quoted / double-quoted scalars, true/false/null, numbers,
// full-line and trailing comments, literal block scalars (| and |-).
// Anything outside this subset throws with the line number, so a bad file
// fails loudly instead of parsing into something wrong. No dependencies.
export function parseYaml(text, sourceName = "yaml") {
  const lines = [];
  const rawLines = text.split(/\r?\n/);
  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    if (/^\s*#/.test(raw) || raw.trim() === "") continue; // comment / blank
    const indent = raw.match(/^ */)[0].length;
    if (raw[indent] === "\t") {
      throw new Error(`${sourceName}:${i + 1}: tabs are not allowed in YAML indentation`);
    }
    lines.push({ n: i + 1, indent, text: raw.slice(indent) });
  }
  let pos = 0;

  function fail(line, msg) {
    throw new Error(`${sourceName}:${line}: ${msg}`);
  }

  function stripComment(s) {
    // A # starts a comment only outside quotes and after whitespace.
    let inS = false;
    let inD = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === "'" && !inD) inS = !inS;
      else if (c === '"' && !inS) inD = !inD;
      else if (c === "#" && !inS && !inD && i > 0 && /\s/.test(s[i - 1])) return s.slice(0, i).trimEnd();
    }
    return s;
  }

  function scalar(s, line) {
    const t = stripComment(s).trim();
    if (t === "") return null;
    if (t === "true") return true;
    if (t === "false") return false;
    if (t === "null" || t === "~") return null;
    if (/^-?\d+$/.test(t)) return Number(t);
    if (/^-?\d+\.\d+$/.test(t)) return Number(t);
    if (t.startsWith('"') && t.endsWith('"') && t.length >= 2) {
      try {
        return JSON.parse(t);
      } catch {
        fail(line, `bad double-quoted scalar: ${t}`);
      }
    }
    if (t.startsWith("'") && t.endsWith("'") && t.length >= 2) {
      return t.slice(1, -1).replace(/''/g, "'");
    }
    if (t === "[]") return [];
    if (t === "{}") return {};
    if (t.startsWith("[") || t.startsWith("{")) {
      fail(line, `flow collections are not supported in this parser: ${t}`);
    }
    return t;
  }

  function blockScalar(firstLine, indent, chomping) {
    // Collect the following lines that are more indented than the key.
    const collected = [];
    while (pos < lines.length && (lines[pos].indent > indent || lines[pos].text === "")) {
      collected.push(lines[pos]);
      pos++;
    }
    // Rebuild from the raw source lines so the original relative indent survives.
    const out = [];
    let bi = null;
    for (const l of collected) {
      const raw = rawLines[l.n - 1];
      if (raw.trim() === "") {
        out.push("");
        continue;
      }
      if (bi === null) bi = raw.match(/^ */)[0].length;
      out.push(raw.slice(bi));
    }
    let s = out.join("\n");
    if (chomping === "-") s = s.replace(/\n+$/, "");
    else s = `${s}\n`;
    return s;
  }

  function parseBlock(indent) {
    if (pos >= lines.length) return null;
    const first = lines[pos];
    if (first.indent < indent) return null;
    if (first.text.startsWith("- ") || first.text === "-") return parseList(first.indent);
    return parseMap(first.indent);
  }

  function parseMap(indent) {
    const obj = {};
    while (pos < lines.length) {
      const l = lines[pos];
      if (l.indent !== indent) break;
      if (l.text.startsWith("- ")) break;
      const colon = findKeyColon(l.text);
      if (colon === -1) fail(l.n, `expected "key: value", got: ${l.text}`);
      const key = scalar(l.text.slice(0, colon), l.n);
      if (typeof key !== "string") fail(l.n, `map keys must be plain strings: ${l.text}`);
      const rest = l.text.slice(colon + 1).trim();
      pos++;
      if (rest === "|" || rest === "|-") {
        obj[key] = blockScalar(l.n, indent, rest === "|-" ? "-" : "keep");
      } else if (rest === "") {
        // Nested block, or explicit null.
        if (pos < lines.length && lines[pos].indent > indent) {
          obj[key] = parseBlock(indent + 1);
        } else {
          obj[key] = null;
        }
      } else {
        obj[key] = scalar(rest, l.n);
      }
    }
    return obj;
  }

  function parseList(indent) {
    const arr = [];
    while (pos < lines.length) {
      const l = lines[pos];
      if (l.indent !== indent || !l.text.startsWith("-")) break;
      const after = l.text === "-" ? "" : l.text.slice(1).trimStart();
      if (after === "") {
        pos++;
        arr.push(pos < lines.length && lines[pos].indent > indent ? parseBlock(indent + 1) : null);
        continue;
      }
      // "- key: value" starts an inline map whose first key is on the dash line.
      const colon = findKeyColon(after);
      if (colon !== -1 && !after.startsWith('"') && !after.startsWith("'")) {
        // Rewrite the line as a map entry at indent+2 and parse the map.
        lines[pos] = { n: l.n, indent: indent + 2, text: after };
        arr.push(parseMap(indent + 2));
      } else {
        pos++;
        arr.push(scalar(after, l.n));
      }
    }
    return arr;
  }

  function findKeyColon(s) {
    let inS = false;
    let inD = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === "'" && !inD) inS = !inS;
      else if (c === '"' && !inS) inD = !inD;
      else if (c === ":" && !inS && !inD && (i + 1 === s.length || s[i + 1] === " ")) return i;
    }
    return -1;
  }

  const result = parseBlock(0);
  if (pos < lines.length) fail(lines[pos].n, `unexpected content: ${lines[pos].text}`);
  return result ?? {};
}
