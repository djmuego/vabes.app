import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT_BLOCK_RE =
  /\/\* App dashboard skin[\s\S]*?:root\s*\{([\s\S]*?)\n\}/;

function parseDashboardV2RootBlock(cssText) {
  const m = ROOT_BLOCK_RE.exec(cssText);
  if (!m) return null;
  const body = m[1];
  const pick = (name) => {
    const re = new RegExp(`--${name}\\s*:\\s*([^;\\n]+)`, "i");
    const hit = re.exec(body);
    return hit ? hit[1].trim() : null;
  };
  return {
    statusOk: pick("status-ok"),
    platformAccent: pick("platform-accent"),
    ok: pick("ok"),
  };
}

function assertStatusGreenSplit(tokens) {
  if (!tokens?.statusOk || !tokens?.platformAccent) return false;
  if (tokens.statusOk.toLowerCase() === tokens.platformAccent.toLowerCase()) return false;
  return Boolean(tokens.ok && tokens.ok.includes("status-ok"));
}

const here = dirname(fileURLToPath(import.meta.url));
const indexHtml = readFileSync(join(here, "..", "index.html"), "utf8");
const styleStart = indexHtml.indexOf('<style id="dashboard-site-v2">');
const styleEnd = indexHtml.indexOf("</style>", styleStart);
const v2Css = indexHtml.slice(styleStart, styleEnd);

test("dashboard v2 keeps green status tokens separate from burgundy accent", () => {
  const tokens = parseDashboardV2RootBlock(v2Css);
  assert.equal(tokens.statusOk, "#49b588");
  assert.equal(tokens.platformAccent, "#c56b72");
  assert.ok(assertStatusGreenSplit(tokens));
});

test("mutation: burgundy --ok fails split guard", () => {
  const broken = parseDashboardV2RootBlock(
    v2Css.replace("--ok: var(--status-ok)", "--ok: #c56b72"),
  );
  assert.equal(assertStatusGreenSplit(broken), false);
});

test("v2 codex chip uses platform accent not status green", () => {
  assert.match(v2Css, /\.vd\.codex\s*\{\s*color:\s*var\(--platform-accent\)/);
});

test("settings vow success stays on green status token", () => {
  assert.match(
    indexHtml,
    /\.vow-set\s+\.vow-ok\s*\{\s*color:\s*var\(--status-ok/,
  );
  assert.doesNotMatch(
    indexHtml,
    /\.vow-set\s+\.vow-ok\s*\{[^}]*--platform-accent/,
  );
});

test("representative status selectors keep semantic colors", () => {
  assert.match(indexHtml, /\.s-stuck\s+\.dot\s*\{[^}]*var\(--bad\)/);
  assert.match(indexHtml, /\.ml\.m-down\s*\{[^}]*var\(--bad\)/);
  assert.match(indexHtml, /\.ml\.m-amber\s*\{[^}]*var\(--warn\)/);
  assert.match(indexHtml, /\.ml\.m-off\s*\{[^}]*var\(--dim\)/);
  assert.match(v2Css, /\.conn\s*\{[^}]*var\(--okf\)/);
  assert.match(v2Css, /\.pw\.go[^}]*color:\s*var\(--status-ok\)/);
});

test("settings state labels remain text-backed not color-only", () => {
  assert.match(indexHtml, /vow-state/);
  assert.match(indexHtml, /T\('Ключ сохранён','Key saved'\)/);
  assert.match(indexHtml, /T\('Ошибка: ','Error: '\)/);
  assert.match(indexHtml, /T\('Ключа нет\./);
});

test("mutation: burgundy vow-ok fails success guard", () => {
  const broken = indexHtml.replace(
    ".vow-set .vow-ok{color:var(--status-ok,#49b588)}",
    ".vow-set .vow-ok{color:var(--platform-accent,#c56b72)}",
  );
  assert.match(broken, /\.vow-set\s+\.vow-ok\s*\{[^}]*--platform-accent/);
});
