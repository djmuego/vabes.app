import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const launchDir = path.join(repoRoot, 'launch');
const forbidden = /D:\\project\\vibes\.app/i;

test('launch scripts do not hardcode dead vibes.app path', () => {
  for (const name of ['sync-index-from-luna.cmd', 'restart-server.ps1', 'start-monitor.ps1']) {
    const text = fs.readFileSync(path.join(launchDir, name), 'utf8');
    assert.equal(forbidden.test(text), false, `${name} must not reference D:\\project\\vibes.app`);
  }
});

test('sync-index-from-luna resolves destination relative to launch folder', () => {
  const cmd = fs.readFileSync(path.join(launchDir, 'sync-index-from-luna.cmd'), 'utf8');
  assert.match(cmd, /set "ROOT=%~dp0\.\."/);
  assert.match(cmd, /set "DST=%ROOT%\\app\\index\.html"/);
});
