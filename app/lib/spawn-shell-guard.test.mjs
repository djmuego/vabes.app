import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.join(here, '..');
const repoRoot = path.join(appRoot, '..');
const allow = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'spawn-shell-guard-allowlist.json'), 'utf8'));
const siteKey = (s) => `${s.file}\0${s.line}\0${s.text}`;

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
  const allowSet = new Set(allow.map(siteKey));
  const nonFalse = [];
  for (const s of sites) {
    if (/\bshell\s*:\s*false\b/.test(s.text)) continue;
    nonFalse.push(s);
    const key = siteKey(s);
    assert.ok(allowSet.has(key), `${s.file}:${s.line}: disallowed non-false shell option (${s.text})`);
  }
  assert.equal(nonFalse.length, allow.length, 'non-false shell sites match allow-list size');
  const seen = new Set(nonFalse.map(siteKey));
  for (const a of allow) assert.ok(seen.has(siteKey(a)), `stale allow-list entry ${a.file}:${a.line}`);
}

test('spawn shell guard matches base allow-list', () => {
  const sites = SCAN_ROOTS.flatMap(({ root, prefix }) => walkNonTestMjs(root, prefix));
  guardSites(sites);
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
  const idxReject = src.lastIndexOf('rejectsShellWithPromptArgv', idxShell);
  assert.ok(idxReject >= 0 && idxReject < idxShell, 'rejectsShellWithPromptArgv precedes shell: useShell spawn');
});