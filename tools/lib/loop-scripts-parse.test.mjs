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
    const capLine = src.match(/daily cap reached[\s\S]{0,200}/);
    assert(capLine);
    assert.doesNotMatch(capLine[0], /Start-Sleep -Seconds 1800/);
    assert.match(
      capLine[0],
      /if \(\$runOnce\)\s*\{\s*Log \$capMessage;\s*break\s*\}[\s\S]*Wait-Loop 30/,
    );
    assert.match(
      src,
      /Log "iteration \$i end[\s\S]*if \(\$runOnce\)\s*\{\s*break\s*\}[\s\S]*Invoke-LoopClassify/,
    );
    assert.match(src, /if \(\$code -notin 0,10,11,12\)/);
    assert.match(src, /Invoke-LoopRevive/);
    assert.match(src, /if \(Test-Path \$stop\)[\s\S]*Invoke-LoopRevive/);
    assert.doesNotMatch(src, /too many failures in a row \(\$fails\) - exiting\./);
    assert.match(src, /\$failRounds\+\+[\s\S]*\$failRounds -ge 8[\s\S]*still failing after 8 rounds - exiting\./);
    assert.match(src, /30 \* \[Math\]::Pow\(2, \$failRounds - 1\), 180/);
    assert.match(
      src,
      /too many failures in a row \(\$fails\) - waiting \$waitMin min \(round \$failRounds\)[\s\S]*Wait-Loop \$waitMin/,
    );
  });

  test(`${rel}: limit and login runs do not increment fails`, () => {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    for (const kind of ['limit', 'login']) {
      const block = src.match(
        new RegExp(`elseif \\(\\$kind -eq '${kind}'\\) \\{[\\s\\S]*?\\n  \\}`),
      );
      assert(block, kind);
      assert.doesNotMatch(block[0], /\$fails\+\+|\$netFails\+\+/);
      assert.match(block[0], /Wait-Loop 30/);
      assert.match(block[0], /continue/);
    }
  });
}