import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./install-vabes-mcp.ps1', import.meta.url));

function whatIf(client) {
  return spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Client', client, '-WhatIf'], {
    encoding: 'utf8',
    cwd: path.dirname(script),
  });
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