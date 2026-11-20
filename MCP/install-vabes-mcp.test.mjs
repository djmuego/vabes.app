import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./install-vabes-mcp.ps1', import.meta.url));

function whatIf(client, { remove = false } = {}) {
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Client', client, '-WhatIf'];
  if (remove) args.push('-Remove');
  return spawnSync('powershell.exe', args, { encoding: 'utf8', cwd: path.dirname(script) });
}

function folderHash(dir) {
  const files = fs.readdirSync(dir).filter((name) => fs.statSync(path.join(dir, name)).isFile()).sort();
  return createHash('sha256').update(files.map((name) => {
    const buf = fs.readFileSync(path.join(dir, name));
    return `${name}:${buf.length}:${createHash('sha256').update(buf).digest('hex')}`;
  }).join('|')).digest('hex');
}

test('install helper -WhatIf names vabes for each client', () => {
  for (const client of ['claude', 'codex', 'cursor', 'claude-desktop']) {
    const run = whatIf(client);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /name=vabes/);
    assert.match(run.stdout, new RegExp(`client=${client}`));
    assert.match(run.stdout, /MCP\\server\.mjs/);
  }
});

test('install helper -WhatIf does not mutate MCP fixture files', () => {
  const dir = path.dirname(script);
  const before = folderHash(dir);
  for (const client of ['claude', 'codex', 'cursor', 'claude-desktop']) {
    assert.equal(whatIf(client).status, 0);
  }
  assert.equal(whatIf('cursor', { remove: true }).status, 0);
  assert.equal(folderHash(dir), before);
});

test('install helper -WhatIf -Remove names remove-only action', () => {
  const run = whatIf('cursor', { remove: true });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /remove the vabes entry only/i);
});