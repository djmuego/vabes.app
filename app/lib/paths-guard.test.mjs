import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.join(here, '..');
const launchRoot = path.join(appRoot, '..', 'launch');
const allow = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'paths-drive-guard-allowlist.json'), 'utf8'));

const SKIP_UNDER_APP = new Set(['lanes.json', 'index.html']);
const DRIVE_RX = /\b([A-Za-z]):\\([^\s"'`;]+)/g;

function normDriveHit(full) {
  return full.replace(/\\{2,}/g, '\\');
}

function driveHits(text) {
  const hits = [];
  let m;
  while ((m = DRIVE_RX.exec(text)) !== null) {
    const full = normDriveHit(`${m[1]}:\\${m[2]}`);
    if (full.startsWith('C:\\Windows')) continue;
    if (full.length < 7) continue;
    hits.push(full);
  }
  return hits;
}

function collectSites(root, relPrefix) {
  const sites = [];
  const walk = (dir, rel) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      const sub = rel ? `${rel}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        if (ent.name === 'fixtures' || ent.name === 'node_modules' || ent.name === '.tmp') continue;
        walk(full, sub);
        continue;
      }
      if (!/\.(?:mjs|js|tsx?|ps1|cmd|vbs)$/i.test(ent.name)) continue;
      if (/\.test\.mjs$/i.test(ent.name)) continue;
      if (relPrefix === 'app' && SKIP_UNDER_APP.has(ent.name)) continue;
      const file = `${relPrefix}/${sub.replace(/\\/g, '/')}`;
      const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
      lines.forEach((text, i) => {
        const matches = driveHits(text);
        if (!matches.length) return;
        for (const hit of matches) {
          sites.push({ file, line: i + 1, hit });
        }
      });
    }
  };
  walk(root, '');
  return sites;
}

const siteKey = (s) => `${s.file}\0${s.hit}`;

function guardSites(sites) {
  const needed = new Map();
  for (const a of allow) {
    const k = siteKey(a);
    needed.set(k, (needed.get(k) ?? 0) + (a.count ?? 1));
  }
  for (const s of sites) {
    const k = siteKey(s);
    const n = needed.get(k);
    if (n) {
      needed.set(k, n - 1);
      continue;
    }
    assert.fail(`${s.file}:${s.line}: undocumented drive path ${s.hit}`);
  }
  for (const [k, n] of needed) {
    assert.equal(n, 0, `stale allow-list entry ${k.split('\0')[0]} ${k.split('\0')[1]}`);
  }
}

test('paths drive guard matches allow-list', () => {
  guardSites([...collectSites(appRoot, 'app'), ...collectSites(launchRoot, 'launch')]);
});

test('paths drive guard allow-list keys ignore line number', () => {
  const sites = [...collectSites(appRoot, 'app'), ...collectSites(launchRoot, 'launch')];
  guardSites(sites.map((s) => ({ ...s, line: s.line + 5000 })));
});

test('paths drive guard rejects new hard-coded path', () => {
  assert.throws(() => guardSites([{
    file: 'app/lib/fixtures/paths-drive-guard-probe.mjs',
    line: 1,
    hit: 'Q:\\brand-new',
  }]));
});