import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const scripts = [
  'cursor-loop/cursor-loop.ps1',
  'claude-sonnet-loop/cursor-loop.ps1',
  'codex-loop/cursor-loop.ps1',
];

for (const rel of scripts) {
  test(`${rel} parses and has one Wait-Loop`, () => {
    const file = path.join(root, rel);
    const src = fs.readFileSync(file, 'utf8');
    execSync(
      `powershell -NoProfile -Command "[void][ScriptBlock]::Create((Get-Content -Raw -LiteralPath '${file.replace(/'/g, "''")}'))"`,
      { stdio: 'pipe' },
    );
    const fnMatches = src.match(/function Wait-Loop/g) ?? [];
    assert.equal(fnMatches.length, 1);
    assert.match(src, /if \(\$result -match 'RESULT: IDLE'\)[\s\S]*Wait-Loop/);
    assert.match(src, /daily cap reached[\s\S]*Wait-Loop 30/);
    const idleLine = src.match(/if \(\$result -match 'RESULT: IDLE'\).*/);
    assert(idleLine);
    assert.doesNotMatch(idleLine[0], /Start-Sleep -Seconds \(\$cfg\.idlePauseMinutes/);
    const capLine = src.match(/daily cap reached[\s\S]{0,120}/);
    assert(capLine);
    assert.doesNotMatch(capLine[0], /Start-Sleep -Seconds 1800/);
  });
}

test('mutation: limit run must not increment fails when wake present', () => {
  const src = fs.readFileSync(path.join(root, 'cursor-loop/cursor-loop.ps1'), 'utf8');
  const limitBlock = src.match(/elseif \(\$kind -eq 'limit'\) \{[\s\S]*?\n  \}/);
  assert(limitBlock);
  assert.doesNotMatch(limitBlock[0], /\$fails\+\+/);
  assert.match(limitBlock[0], /continue/);
});