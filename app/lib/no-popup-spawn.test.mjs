// NO-POPUP-4 regression guard: background launches must never open a console / Windows Terminal window.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hiddenCmd } from './hidden-cmd.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
function walk(dir, ext, out = []) {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['node_modules', 'logs', '.tmp'].includes(e.name)) walk(rel, ext, out); }
    else if (ext.test(e.name) && !/\.test\.mjs$/.test(e.name)) out.push(rel);
  }
  return out;
}

test('hiddenCmd gives cmd a windowless console instead of no console', () => {
  const [cmd, args, opts] = hiddenCmd('"C:\\x y\\a.cmd"', { A: '1' });
  assert.equal(cmd, 'cmd.exe');
  assert.deepEqual(args, ['/d', '/v:off', '/s', '/c', '""C:\\x y\\a.cmd""']);
  assert.equal(opts.windowsHide, true);
  assert.notEqual(opts.detached, true, 'detached = DETACHED_PROCESS: every console program under it opens a window');
  assert.equal(opts.stdio, 'ignore');
  assert.equal(opts.windowsVerbatimArguments, true);
  assert.deepEqual(opts.env, { A: '1' });
});

test('detached spawns exist only for the managed lane and owner-clicked windows', () => {
  const allowed = [
    /const opts = \{ env, detached: true, windowsHide: true/, // managed lane: node itself, hides its own children
    /spawn\('explorer\.exe'/, /spawn\('notepad\.exe'/, // owner opened a folder or file
    /'\/c', `"start "" /, // owner clicked a pult app button
  ];
  const offenders = [];
  for (const rel of walk('app', /\.(mjs|cjs)$/).concat(walk('launch', /\.(mjs|cjs)$/))) {
    read(rel).split('\n').forEach((line, i) => {
      if (/detached:\s*true/.test(line) && !/^\s*\/\//.test(line) && !allowed.some(re => re.test(line))) offenders.push(`${rel}:${i + 1}`);
    });
  }
  assert.deepEqual(offenders, [], 'use hiddenCmd() for background console work');
});

test('board lanes and log sync go through hiddenCmd', () => {
  const src = read('app/monitor.mjs');
  assert.equal((src.match(/spawn\(\.\.\.hiddenCmd\(/g) || []).length, 2, 'launch() and psHidden()');
  assert.deepEqual(src.split('\n').filter(l => /spawn\('cmd\.exe'/.test(l)).map(l => /"start "" /.test(l)), [true],
    'the only direct cmd spawn is the owner-clicked pult app');
  assert.doesNotMatch(src, /[^a-zA-Z]spawn\('powershell/, 'a lane PowerShell must run under hiddenCmd to outlive a board restart');
  assert.deepEqual(src.split('\n').filter(l => /spawn\(.*\],\s*opts\s*\)/i.test(l)).map(l => /managed-loop\.mjs/.test(l)), [true],
    'the detached opts are allowlisted for the managed lane only');
  assert.doesNotMatch(src, /\.\.\.opts\b/);
  assert.match(src, /if \(script\.includes\('%'\)\) return/, 'cmd would expand %NAME% in a lane script path');
  assert.match(src, /\$pp\.CreationDate -le \$p\.CreationDate/, 'the wrapper cmd dies with the board, so its PID can be reused: kill only a parent older than the lane');
});

test('PowerShell launchers start processes hidden', () => {
  const ownerWindows = /Start-Process (msedge|-FilePath \$companion)/; // dashboard window and desktop widget
  const files = walk('launch', /\.ps1$/).concat(...['tools/cursor-loop', 'tools/codex-loop', 'tools/claude-sonnet-loop',
    'tools/hermes-loop', 'tools/night', 'tools/night-planner', 'tools/herdr'].map(d => walk(d, /\.ps1$/)));
  assert.ok(files.length >= 15, `scanned ${files.length} scripts`);
  for (const rel of files) {
    const text = read(rel);
    for (const line of text.split('\n').filter(l => /Start-Process\b/.test(l) && !/^\s*#/.test(l))) {
      assert.ok(/-WindowStyle Hidden/.test(line) || ownerWindows.test(line), `${rel}: ${line.trim()}`);
    }
    const infos = (text.match(/ProcessStartInfo\]?::new|New-Object System\.Diagnostics\.ProcessStartInfo/g) || []).length;
    const hidden = (text.match(/CreateNoWindow\s*=\s*\$true/g) || []).length;
    assert.ok(hidden >= infos, `${rel}: every ProcessStartInfo sets CreateNoWindow`);
  }
});

test('scheduled tasks run through the hidden wscript runner, or conhost --headless without VBScript (AUTOSTART-1)', () => {
  const install = read('launch/install-autostart.ps1');
  assert.match(install, /^\$runner = \$wscript\r?$/m);
  assert.match(install, /\$runner = \$conhost\r?\n(?:\s*#.*\r?\n)?\s*\$psCommand = "--headless /);
  assert.match(install, /Get-TaskXml '[^']+' \$runner \$startArgs/);
  assert.match(install, /Get-TaskXml '[^']+' \$runner \$watchArgs/);
  assert.doesNotMatch(install, /Get-TaskXml '[^']+' \$pwsh/);
  assert.match(read('launch/run-hidden.vbs'), /shell\.Run\(commandLine, 0, True\)/);
});
