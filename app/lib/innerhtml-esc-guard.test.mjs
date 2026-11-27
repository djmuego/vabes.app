import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const allow = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'innerhtml-esc-guard-allowlist.json'), 'utf8'));
const siteKey = (s) => `${s.file}\0${s.text}`;

function collectMainScript(html) {
  const start = html.search(/<script>\r?\n(?:const|let) TOKEN=/);
  assert.ok(start >= 0, 'main script');
  const end = html.indexOf('// End project setup.', start);
  const close = html.indexOf('</script>', end);
  const bodyStart = html.indexOf('\n', start) + 1;
  const line0 = html.slice(0, bodyStart).split(/\r?\n/).length;
  const sites = [];
  for (const [i, text] of html.slice(bodyStart, close).split(/\r?\n/).entries()) {
    if (/\binnerHTML\s*=/.test(text)) sites.push({ file: 'app/index.html', line: line0 + i, text: text.trim() });
  }
  return sites;
}

function collectUi() {
  const ui = path.join(root, 'ui');
  const sites = [];
  const walk = (dir, rel) => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      const sub = rel ? `${rel}/${ent.name}` : ent.name;
      if (ent.isDirectory()) walk(full, sub);
      else if (/\.(?:mjs|js|tsx?)$/.test(ent.name)) {
        const file = `app/ui/${sub.replace(/\\/g, '/')}`;
        const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
        lines.forEach((text, i) => {
          if (/\binnerHTML\s*=/.test(text)) sites.push({ file, line: i + 1, text: text.trim() });
        });
      }
    }
  };
  walk(ui, '');
  return sites;
}

function rhs(line) {
  return (line.match(/\binnerHTML\s*=\s*(.*)$/) || [])[1]?.trim() ?? '';
}

function safeRhs(r) {
  if (/^['"]{2}$/.test(r)) return true;
  if (/^esc\s*\(/.test(r)) return true;
  if (r.includes('${')) return (r.match(/\$\{[^}]+\}/g) || []).every((p) => /esc\s*\(/.test(p));
  if ((/^'[^'$]*'$/.test(r) || /^`[^`$]*`$/.test(r)) && !r.includes('+')) return true;
  return false;
}

function guardSites(sites) {
  const needed = new Map();
  for (const a of allow) {
    const k = siteKey(a);
    needed.set(k, (needed.get(k) ?? 0) + 1);
  }
  for (const s of sites) {
    const k = siteKey(s);
    const n = needed.get(k);
    if (n) {
      needed.set(k, n - 1);
      continue;
    }
    assert.ok(safeRhs(rhs(s.text)), `${s.file}:${s.line}: unescaped innerHTML`);
  }
  for (const [k, n] of needed) assert.equal(n, 0, `stale allow-list entry ${k}`);
}

test('innerHTML esc guard matches base allow-list', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  guardSites([...collectMainScript(html), ...collectUi()]);
});

test('innerHTML esc guard ignores a line inserted above the main script', () => {
  const html = '<!-- esc-guard probe -->\n' + fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  guardSites([...collectMainScript(html), ...collectUi()]);
});

test('innerHTML esc guard rejects raw fixture assignment', () => {
  const bad = fs.readFileSync(path.join(here, 'fixtures', 'innerhtml-esc-guard-bad.mjs'), 'utf8');
  const line = bad.split(/\r?\n/).find((l) => /\binnerHTML\s*=/.test(l)).trim();
  assert.ok(!safeRhs(rhs(line)));
  assert.throws(() => guardSites([{ file: 'app/lib/fixtures/innerhtml-esc-guard-bad.mjs', line: 3, text: line }]));
});