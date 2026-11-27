import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.join(here, '..');
const repoRoot = path.join(appRoot, '..');
const allow = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'spawn-shell-guard-allowlist.json'), 'utf8'));
const siteKey = (s) => `${s.file}\0${s.text}`;

const SCAN_ROOTS = [
  { root: appRoot, prefix: 'app' },
  { root: path.join(repoRoot, 'tools', 'lib'), prefix: 'tools/lib' },
];

function isCommentLine(line) {
  const t = line.trimStart();
  return t.startsWith('//') || t.startsWith('*') || t.startsWith('/**') || t.startsWith('/*');
}

function walkNonTestMjs(dir, prefix) {
  const sites = [];
  if (!fs.existsSync(dir)) return sites;
  const walk = (d, rel) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, ent.name);
      const sub = rel ? `${rel}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        if (ent.name === 'node_modules' || ent.name === 'fixtures') continue;
        walk(full, sub);
      } else if (ent.name.endsWith('.mjs') && !ent.name.endsWith('.test.mjs')) {
        const file = `${prefix}/${sub.replace(/\\/g, '/')}`;
        const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
        lines.forEach((text, i) => {
          if (!/\bshell\s*:/.test(text) || isCommentLine(text)) return;
          if (/rejectsShellWithPromptArgv/.test(text)) return;
          sites.push({ file, line: i + 1, text: text.trim() });
        });
      }
    }
  };
  walk(dir, '');
  return sites;
}

function guardSites(sites) {
  const needed = new Map();
  for (const a of allow) {
    const k = siteKey(a);
    needed.set(k, (needed.get(k) ?? 0) + (a.count ?? 1));
  }
  const nonFalse = [];
  for (const s of sites) {
    if (/\bshell\s*:\s*false\b/.test(s.text)) continue;
    nonFalse.push(s);
    const k = siteKey(s);
    const n = needed.get(k);
    if (n) {
      needed.set(k, n - 1);
      continue;
    }
    assert.ok(false, `${s.file}:${s.line}: disallowed non-false shell option (${s.text})`);
  }
  const expected = allow.reduce((sum, a) => sum + (a.count ?? 1), 0);
  assert.equal(nonFalse.length, expected, 'non-false shell sites match allow-list size');
  for (const [k, n] of needed) assert.equal(n, 0, `stale allow-list entry ${k}`);
}

test('spawn shell guard matches base allow-list', () => {
  const sites = SCAN_ROOTS.flatMap(({ root, prefix }) => walkNonTestMjs(root, prefix));
  guardSites(sites);
});

test('spawn shell guard allow-list keys ignore line number', () => {
  const sites = SCAN_ROOTS.flatMap(({ root, prefix }) => walkNonTestMjs(root, prefix));
  guardSites(sites.map((s) => ({ ...s, line: s.line + 1000 })));
});

test('spawn shell guard rejects shell:true in fixture', () => {
  const bad = fs.readFileSync(path.join(here, 'fixtures', 'spawn-shell-guard-bad.mjs'), 'utf8');
  const line = bad.split(/\r?\n/).find((l) => /\bshell\s*:/.test(l))?.trim();
  assert.ok(line?.includes('shell: true'));
  assert.throws(() => guardSites([{ file: 'app/lib/fixtures/spawn-shell-guard-bad.mjs', line: 4, text: line }]));
});

test('planning architect cli rejects shell with prompt argv before useShell spawn', () => {
  const src = fs.readFileSync(path.join(here, 'planning-architect-cli.mjs'), 'utf8');
  const idxShell = src.indexOf('shell: useShell,');
  assert.ok(idxShell >= 0, 'shell: useShell spawn site');
  const head = src.slice(0, idxShell);
  const call = head.match(/if\s*\(\s*rejectsShellWithPromptArgv\s*\(/);
  assert.ok(call, 'rejectsShellWithPromptArgv call before useShell spawn');
  const callIdx = call.index;
  const spawnIdx = Math.max(head.lastIndexOf('spawnImpl(', idxShell), head.lastIndexOf('spawn(', idxShell));
  assert.ok(spawnIdx >= 0 && callIdx > spawnIdx && callIdx < idxShell, 'call between spawn and shell option');
});