import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { appendBoardRestartEntry, readBoardRestartEntries, restartOriginFromEnv } from './monitor-board-restart-ledger.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const launchDir = path.join(repoRoot, 'launch');
const tmpDir = path.join(repoRoot, '.tmp');
const pwsh = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const forbidden = /D:\\project\\vibes\.app/i;
const outsideResolver = /[DZ]:\\project\\(?!vabes\.app)/i;

function runPwsh(script, args = []) {
  return execFileSync(pwsh, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, ...args], {
    encoding: 'utf8',
    timeout: 120_000,
  });
}

function readLaunch(name) {
  return fs.readFileSync(path.join(launchDir, name), 'utf8');
}

test('start-monitor -NoWindow avoids browser and desktop tidying', () => {
  const text = readLaunch('start-monitor.ps1');
  assert.match(text, /\[switch\]\$NoWindow/);
  assert.match(text, /if \(-not \$NoWindow\) \{ try \{ Start-Transcript/);
  assert.match(text, /if \(\$NoWindow\) \{ try \{ Stop-Transcript/);
  assert.match(text, /if \(-not \$NoWindow\) \{[\s\S]*tidy-pult/);
  assert.match(text, /if \(\$NoWindow\) \{[\s\S]*Stop-Transcript[\s\S]*exit 0[\s\S]*\}[\s\S]*Write-Host "Табло v/);
  const noWindowMsedge = text.match(/if \(\$NoWindow\)[\s\S]*?exit 0[\s\S]*?if \(\$NoWindow\)/);
  assert.ok(noWindowMsedge, 'expected an early -NoWindow exit before the browser launch section');
});

test('server start opens no window unless -OpenWindow; only the owner shortcut passes it', () => {
  const startScript = path.join(launchDir, 'start-monitor.ps1');
  const planOff = JSON.parse(runPwsh(startScript, ['-TestWindowLaunchPlan']).trim());
  const planOn = JSON.parse(runPwsh(startScript, ['-TestWindowLaunchPlan', '-OpenWindow']).trim());
  assert.deepEqual(planOff, { openWindow: false, msedge: false, companion: false });
  assert.deepEqual(planOn, { openWindow: true, msedge: true, companion: true });
  assert.match(readLaunch('start-monitor.vbs'), /-OpenWindow/);
  for (const name of ['restart-server.ps1', 'recover-monitor.ps1']) {
    const t = readLaunch(name);
    assert.doesNotMatch(t, /msedge|start-companion/, `${name} must not open windows`);
    assert.match(t, /param\(\[string\]\$RequestedBy/);
    assert.match(t, /VABES_RESTART_BY/);
  }
  const restartPs = readLaunch('restart-server.ps1');
  assert.match(restartPs, /\$script:RestartBy/);
  assert.match(restartPs, /restart-request.*\$script:RestartReason/s);
});

test('watchdog and autostart pass restart origin for the ledger', () => {
  assert.match(readLaunch('board-watchdog.ps1'), /-RequestedBy 'board-watchdog' -Reason 'watchdog-recover'/);
  assert.match(readLaunch('install-autostart.ps1'), /-RequestedBy autostart -Reason logon/);
  const origin = restartOriginFromEnv({ VABES_RESTART_BY: 'board-watchdog', VABES_RESTART_REASON: 'watchdog-recover' });
  const dir = path.join(tmpDir, `vb2-origin-${Date.now()}`);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'board-restarts.jsonl');
  appendBoardRestartEntry(file, { at: '2026-12-10T06:00:00.000Z', ...origin, version: '1', clientBuild: 'b', node: '24' });
  assert.equal(readBoardRestartEntries(file)[0].by, 'board-watchdog');
  assert.equal(readBoardRestartEntries(file)[0].reason, 'watchdog-recover');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('new launch scripts avoid foreign project paths', () => {
  for (const name of ['board-watchdog.ps1', 'install-autostart.ps1']) {
    const text = readLaunch(name);
    assert.equal(forbidden.test(text), false, `${name} must not reference vibes.app`);
    assert.equal(outsideResolver.test(text), false, `${name} must not hardcode another project root`);
    assert.match(text, /\$PSScriptRoot|\$root/);
  }
});

test('install-autostart -WhatIf prints definitions and skips registration marker', () => {
  const marker = path.join(tmpDir, 'install-autostart-registered.marker');
  const before = fs.existsSync(marker);
  if (before) fs.unlinkSync(marker);
  const out = runPwsh(path.join(launchDir, 'install-autostart.ps1'), ['-WhatIf', '-TestVbsProbeExitCode', '7']); // VBScript works, whatever this machine allows
  assert.match(out, /TASK Vabes Board Start/);
  assert.match(out, /TASK Vabes Board Watchdog/);
  assert.match(out, /trigger: At logon/i);
  assert.match(out, /every 5 minutes/i);
  assert.match(out, /hidden: true/i);
  assert.match(out, /-NoWindow/);
  assert.match(out, /action: \S*\\wscript\.exe \/\/B \/\/Nologo "\S*\\run-hidden\.vbs" "\S*\\start-monitor\.ps1" -NoWindow/i);
  assert.match(out, /action: \S*\\wscript\.exe \/\/B \/\/Nologo "\S*\\run-hidden\.vbs" "\S*\\board-watchdog\.ps1"/i);
  assert.doesNotMatch(out, /action: \S*powershell\.exe/i);
  assert.match(out, /WHATIF: no scheduled tasks were registered/);
  assert.equal(fs.existsSync(marker), false);
});

test('install-autostart falls back to a windowless conhost runner when VBScript is unavailable (AUTOSTART-1)', () => {
  const script = path.join(launchDir, 'install-autostart.ps1');
  for (const args of [['-WhatIf', '-NoVbs'], ['-WhatIf', '-TestVbsProbeExitCode', '0']]) {
    const out = runPwsh(script, args);
    assert.match(out, /action: \S*\\conhost\.exe --headless "\S*\\powershell\.exe" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "\S*\\start-monitor\.ps1" -NoWindow/i, args.join(' '));
    assert.match(out, /action: \S*\\conhost\.exe --headless "\S*\\powershell\.exe" .* -File "\S*\\board-watchdog\.ps1"/i, args.join(' '));
    assert.doesNotMatch(out, /wscript\.exe/i, args.join(' '));
    assert.match(out, /WHATIF: no scheduled tasks were registered/);
  }
});

test('install-autostart exits 1 and registers nothing when neither VBScript nor conhost can run hidden (AUTOSTART-1)', () => {
  const marker = path.join(tmpDir, 'install-autostart-registered.marker');
  if (fs.existsSync(marker)) fs.unlinkSync(marker);
  let failure;
  try { runPwsh(path.join(launchDir, 'install-autostart.ps1'), ['-WhatIf', '-NoVbs', '-TestNoConhost']); } catch (error) { failure = error; }
  assert.equal(failure?.status, 1);
  assert.match(failure.stdout, /conhost\.exe/);
  assert.doesNotMatch(failure.stdout, /action:|WHATIF:/);
  assert.equal(fs.existsSync(marker), false);
});

test('watchdog exits silently when the board answers', () => {
  const log = path.join(tmpDir, 'board-watchdog.log');
  const state = path.join(tmpDir, 'board-watchdog-state.json');
  for (const file of [log, state]) { if (fs.existsSync(file)) fs.unlinkSync(file); }
  runPwsh(path.join(launchDir, 'board-watchdog.ps1'), ['-TestStatus', 'Healthy']);
  const lines = fs.readFileSync(log, 'utf8').trim().split(/\r?\n/);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /probe ok/);
});

test('watchdog invokes recover once when the board is down', () => {
  const log = path.join(tmpDir, 'board-watchdog.log');
  const state = path.join(tmpDir, 'board-watchdog-state.json');
  for (const file of [log, state, path.join(tmpDir, 'board-watchdog-alert.txt')]) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
  runPwsh(path.join(launchDir, 'board-watchdog.ps1'), [
    '-TestStatus', 'Down', '-TestListener', 'Absent', '-TestSkipRecover', '-TestRecoverExitCode', '1',
    '-TestNow', '2026-06-01T00:00:00Z',
  ]);
  assert.match(fs.readFileSync(log, 'utf8'), /probe failed/);
  assert.match(fs.readFileSync(log, 'utf8'), /recover-monitor\.ps1 exit=1/);
  assert.equal(JSON.parse(fs.readFileSync(state, 'utf8')).failures.length, 1);
});

test('watchdog backs off for thirty minutes after three failed recoveries', () => {
  const log = path.join(tmpDir, 'board-watchdog.log');
  const state = path.join(tmpDir, 'board-watchdog-state.json');
  const alert = path.join(tmpDir, 'board-watchdog-alert.txt');
  for (const file of [log, state, alert]) { if (fs.existsSync(file)) fs.unlinkSync(file); }
  const script = path.join(launchDir, 'board-watchdog.ps1');
  const args = ['-TestStatus', 'Down', '-TestListener', 'Absent', '-TestSkipRecover', '-TestRecoverExitCode', '1'];
  runPwsh(script, [...args, '-TestNow', '2026-06-01T00:00:00Z']);
  runPwsh(script, [...args, '-TestNow', '2026-06-01T00:05:00Z']);
  runPwsh(script, [...args, '-TestNow', '2026-06-01T00:10:00Z']);
  assert.ok(fs.existsSync(alert));
  const before = fs.readFileSync(log, 'utf8');
  runPwsh(script, [...args, '-TestNow', '2026-06-01T00:12:00Z']);
  const after = fs.readFileSync(log, 'utf8');
  assert.match(after, /cooldown active until/);
  assert.equal(after.split('probe failed').length, before.split('probe failed').length);
});

test('watchdog waits for three probe failures when a listener is present', () => {
  const log = path.join(tmpDir, 'board-watchdog.log');
  const state = path.join(tmpDir, 'board-watchdog-state.json');
  for (const file of [log, state]) { if (fs.existsSync(file)) fs.unlinkSync(file); }
  const script = path.join(launchDir, 'board-watchdog.ps1');
  const baseArgs = ['-TestStatus', 'Down', '-TestListener', 'Present', '-TestSkipRecover', '-TestRecoverExitCode', '1'];
  runPwsh(script, [...baseArgs, '-TestNow', '2026-06-01T00:00:00Z']);
  runPwsh(script, [...baseArgs, '-TestNow', '2026-06-01T00:01:00Z']);
  let text = fs.readFileSync(log, 'utf8');
  assert.doesNotMatch(text, /recover-monitor\.ps1 exit=/);
  assert.match(text, /probe streak=2\/3/);
  runPwsh(script, [...baseArgs, '-TestNow', '2026-06-01T00:02:00Z']);
  text = fs.readFileSync(log, 'utf8');
  assert.match(text, /recover-monitor\.ps1 exit=1/);
});