import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('launch lanes-runtime.ps1 sets VABES_TOOL_DIRS from lanes.json', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-launch-lanes-'));
  const appDir = path.join(root, 'app');
  fs.mkdirSync(appDir, { recursive: true });
  fs.writeFileSync(
    path.join(appDir, 'lanes.json'),
  JSON.stringify({ runtime: { toolDirs: [path.join('X:', 'tools', 'node-v24')] } }),
  );
  const script = path.join(repoRoot, 'launch', 'lanes-runtime.ps1');
  const out = execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-ExecutionPolicy',
      'Bypass',
      '-Command',
      `. '${script.replace(/'/g, "''")}'; Import-VabesLanesRuntimeEnv -Root '${root.replace(/'/g, "''")}'; Write-Output $env:VABES_TOOL_DIRS`,
    ],
    { encoding: 'utf8' },
  ).trim();
  assert.ok(out.includes(path.join('X:', 'tools', 'node-v24')));
});