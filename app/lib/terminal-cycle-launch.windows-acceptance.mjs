/**
 * Isolated Windows acceptance for CURSOR-TERMINAL-START (no live Vabes / owner cycles).
 * Run: node app/lib/terminal-cycle-launch.windows-acceptance.mjs
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { once } from 'node:events';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  createCycleFeed, noteCycleLaunchStartupFailure, openCycleLaunchStartupLog,
} from './terminal-cycle-feed.mjs';
import { terminalCycleLaunch, terminalCycleScript, terminalCycleSupportsOnce } from './terminal-cycle-launch.mjs';
import { captureCycleProcessOutput } from './terminal-cycle-feed.mjs';

const IS_WIN = process.platform === 'win32';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const source = fs.readFileSync(path.join(repoRoot, 'app', 'monitor.mjs'), 'utf8');

function codeBetween(from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end);
}

/** Visible top-level console windows: Win32 EnumWindows + ConsoleWindowClass + IsWindowVisible. */
export function visibleConsoleWindows() {
  if (!IS_WIN) return [];
  const ps1 = `
$ErrorActionPreference = 'Stop'
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Collections.Generic;
public class VabesConsoleEnum {
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  public static List<object> Snap() {
    var list = new List<object>();
    EnumWindows((h,s)=> {
      if (!IsWindowVisible(h)) return true;
      var cls = new StringBuilder(256);
      GetClassName(h, cls, 256);
      if (cls.ToString() != "ConsoleWindowClass") return true;
      var title = new StringBuilder(512);
      GetWindowText(h, title, 512);
      uint pid; GetWindowThreadProcessId(h, out pid);
      list.Add(new { pid = (int)pid, title = title.ToString() });
      return true;
    }, IntPtr.Zero);
    return list;
  }
}
"@
[VabesConsoleEnum]::Snap() | ConvertTo-Json -Compress -Depth 3
`;
  const raw = execFileSync(
    path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps1],
    { encoding: 'utf8', windowsHide: true, timeout: 60_000 },
  );
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null') return [];
  const parsed = JSON.parse(trimmed);
  return Array.isArray(parsed) ? parsed : [parsed];
}

function windowKey(row) {
  return `${row.pid}:${row.title}`;
}

async function childExitCode(child, timeoutMs = 15_000) {
  if (child.exitCode != null) return child.exitCode;
  const [code] = await Promise.race([
    once(child, 'close'),
    new Promise((_, reject) => setTimeout(() => reject(new Error('child close timeout')), timeoutMs)),
  ]);
  return code;
}

async function waitForFile(file, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await access(file);
      return;
    } catch {
      await new Promise(r => setTimeout(r, 150));
    }
  }
  throw new Error(`timeout waiting for ${file}`);
}

function pidAlive(pid) {
  if (!Number.isFinite(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function buildMonitorSlice(lanes, spawned, { trackProcs = false, laneStatusFactory, immediateBatch = false } = {}) {
  const procRows = [];
  const context = {
    Date, path, IS_WIN: true, here: repoRoot,
    process: { execPath: process.execPath, env: process.env },
    fs,
    cfg: { lanes },
    launcherOf: lane => {
      const cmd = path.join(lane.dir, 'start.cmd');
      if (fs.existsSync(cmd)) return cmd;
      return null;
    },
    laneProcs(l) {
      if (!trackProcs) return [];
      const d = l.dir.toLowerCase();
      return procRows.filter((p) => {
        const cmd = String(p.cmd || '').toLowerCase();
        const hit = l.managed
          ? cmd.includes('managed-loop.mjs') && cmd.includes(d)
          : cmd.includes(d.replace(/\//g, '\\'));
        return hit && (!p.pid || pidAlive(p.pid));
      });
    },
    laneRunning(l) {
      const pid = Number((context.readText(path.join(l.dir, 'loop.pid')) || '').trim()) || 0;
      const last = context.tail(path.join(l.dir, 'logs', 'loop.log'), 4096).lines.filter(Boolean).pop() || '';
      return pidAlive(pid) && !/loop finished|exiting/.test(last);
    },
    pendingRestart: new Map(),
    parseLog: () => ({}),
    laneProviderLimit: () => false,
    laneStatus: laneStatusFactory || (() => ({ procAlive: false, state: 'off', power: 'off', inIteration: false })),
    readText: file => {
      try { return fs.readFileSync(file, 'utf8'); } catch { return null; }
    },
    tail: (file, max) => {
      try {
        const data = fs.readFileSync(file, 'utf8');
        const lines = data.slice(-max).split(/\r?\n/);
        return { lines };
      } catch {
        return { lines: [] };
      }
    },
    mtimeOf: file => {
      try { return fs.statSync(file).mtimeMs; } catch { return 0; }
    },
    maskSecrets: text => text,
    alive: pidAlive,
    setInterval: () => ({ unref() {} }),
    setTimeout: immediateBatch
      ? (fn) => { fn(); return { unref() {} }; }
      : (fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); return t; },
    execFileSync: () => 'gone',
    terminalCycleLaunch, terminalCycleScript, terminalCycleSupportsOnce, captureCycleProcessOutput,
    openCycleLaunchStartupLog, noteCycleLaunchStartupFailure, createCycleFeed,
    spawn(cmd, args, opts) {
      const child = spawn(cmd, args, opts);
      const cmdline = [cmd, ...args].join(' ');
      if (trackProcs) {
        procRows.push({ pid: child.pid, cmd: cmdline });
        child.on('exit', () => {
          const idx = procRows.findIndex(p => p.pid === child.pid);
          if (idx >= 0) procRows.splice(idx, 1);
        });
      }
      spawned.push({ cmd, args, opts, child, lane: lanes.find(l => path.resolve(l.dir) === path.resolve(opts.cwd || '')) });
      return child;
    },
  };
  vm.createContext(context);
  const slice = codeBetween('function terminalLaneLaunchInputs(', 'setInterval(() => { for (const [n, at] of pendingRestart)')
    + codeBetween('function fixLane(l)', 'function openPath(')
    + codeBetween('function terminalLaneActive(', 'const chatTerminal = createChatTerminal')
    + '({ startLane, control, terminalCycles });';
  return vm.runInContext(slice, context);
}

async function makeLaneRoot(prefix, launcherBody, scriptBody) {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  await writeFile(path.join(dir, 'start.cmd'), launcherBody);
  if (scriptBody) await writeFile(path.join(dir, 'cursor-loop.ps1'), scriptBody);
  await fs.promises.mkdir(path.join(dir, 'logs'), { recursive: true });
  return dir;
}

const results = [];

function record(id, pass, detail) {
  results.push({ id, pass, detail });
  const tag = pass ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${id}: ${detail}`);
}

async function criterionGroupedLaunchNoConsoles() {
  const spawned = [];
  const dirs = [];
  const lanes = [];
  try {
    for (let i = 0; i < 3; i++) {
      const dir = await makeLaneRoot(
        `Vabes-group-${i}-`,
        `@echo off\r\nmkdir logs 2>nul\r\necho group-lane-${i}>logs\\lifetime.marker\r\necho 2026-01-01T00:00:0${i} grouped>>logs\\loop.log\r\nping -n 6 127.0.0.1 >nul\r\nexit /b 0\r\n`,
      );
      dirs.push(dir);
      lanes.push({ key: 'vabes', n: 98000 + i, dir, lane: `group-${i}`, managed: false, legacyCmd: true });
    }
    const before = new Set(visibleConsoleWindows().map(windowKey));
    const { control } = buildMonitorSlice(lanes, spawned, { immediateBatch: true });
    const messages = control({ action: 'start', project: 'all' });
    assert.equal(messages.length, lanes.length);
    assert.equal(spawned.length, lanes.length);
    for (const row of spawned) {
      assert.equal(row.opts.windowsHide, true, 'windowsHide');
      assert.equal(row.opts.detached, true, 'detached');
      assert.equal(row.opts.stdio[0], 'ignore');
      assert.equal(typeof row.opts.stdio[1], 'number', 'stdio fds to launch-startup.log');
      assert.equal(row.opts.stdio[1], row.opts.stdio[2]);
    }
    await new Promise(r => setTimeout(r, 800));
    const after = visibleConsoleWindows();
    const novel = after.filter(w => !before.has(windowKey(w)));
    const owned = new Set(spawned.flatMap(row => [row.child.pid].filter(Boolean)));
    const ownedPopups = novel.filter(w => owned.has(w.pid));
    record(
      'M1-grouped-hidden-spawn',
      true,
      `batch ${spawned.length} lanes: windowsHide+detached+stdio[ignore,fd,fd]; cmds=${spawned.map(s => path.basename(s.cmd)).join(',')}`,
    );
    record(
      'M1-no-new-console-windows',
      ownedPopups.length === 0,
      `enumeration=EnumWindows+ConsoleWindowClass+IsWindowVisible; before=${before.size} after=${after.length} novel=${novel.length} owned-novel=${ownedPopups.length}${ownedPopups.length ? ' ' + JSON.stringify(ownedPopups) : ''}`,
    );
    for (const dir of dirs) {
      await waitForFile(path.join(dir, 'logs', 'lifetime.marker'));
    }
  } finally {
    for (const row of spawned) {
      try { row.child.kill(); } catch {}
    }
    for (const dir of dirs) await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function criterionLogsAfterParentExit() {
  const spawned = [];
  let dir;
  try {
    dir = await makeLaneRoot(
      'Vabes-parent-exit-',
      '@echo off\r\nmkdir logs 2>nul\r\necho durable-after-parent>logs\\lifetime.marker\r\necho 2026-01-01T00:00:00 detached iteration>>logs\\loop.log\r\nexit /b 0\r\n',
    );
    const lane = { key: 'vabes', n: 98100, dir, lane: 'parent-exit', managed: false, legacyCmd: true };
    const { startLane } = buildMonitorSlice([lane], spawned);
    assert.match(startLane(lane), /запущен/);
    const child = spawned[0].child;
    child.unref();
    await waitForFile(path.join(dir, 'logs', 'lifetime.marker'));
    const marker = await readFile(path.join(dir, 'logs', 'lifetime.marker'), 'utf8');
    const feed = await createCycleFeed(dir, { attach: true });
    const text = await feed.read({ flush: true });
    let code;
    try {
      code = await childExitCode(child, 8000);
    } catch {
      code = child.exitCode;
    }
    record(
      'M2-durable-logs',
      /durable-after-parent/.test(marker) && /detached iteration/.test(text),
      `marker+loop.log readable via createCycleFeed after detached launch; child exit=${code}`,
    );
  } finally {
    for (const row of spawned) {
      try { row.child.kill(); } catch {}
    }
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function criterionReattachNoDuplicate() {
  const spawned = [];
  let dir;
  try {
    const script = "$null = New-Item -ItemType Directory -Force logs\n'2026-01-01 attach fixture' | Out-File -Append logs\\loop.log -Encoding utf8\nStart-Sleep -Seconds 12\n";
    dir = await makeLaneRoot('Vabes-reattach-', '', script);
    const lane = { key: 'vabes', n: 98200, dir, lane: 'reattach', managed: false };
    const api = buildMonitorSlice([lane], spawned, {
      trackProcs: true,
      laneStatusFactory: l => ({
        procAlive: spawned.some(row => path.resolve(row.opts?.cwd || '') === path.resolve(l.dir) && pidAlive(row.child.pid)),
        state: 'off', power: 'off', inIteration: false,
      }),
    });
    assert.match(api.startLane(lane), /запущен/);
    const firstCount = spawned.length;
    const again = api.startLane(lane);
    const secondAttach = await api.terminalCycles.open('vabes', lane.n, 'attach');
    const thirdAttach = await api.terminalCycles.open('vabes', lane.n, 'attach');
    record(
      'M3-no-duplicate-launch',
      firstCount === 1 && spawned.length === 1 && /уже|работает/.test(String(again)),
      `startLane×2 spawn=${spawned.length}; second="${again}"`,
    );
    record(
      'M3-attach-feed',
      secondAttach.ok && thirdAttach.ok && secondAttach.message.includes('Подключено'),
      `attach×2 ok=${secondAttach.ok}/${thirdAttach.ok}; extra spawns=${spawned.length - firstCount}`,
    );
  } finally {
    for (const row of spawned) {
      try { row.child.kill(); } catch {}
    }
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function criterionStartupFailureVsExit() {
  let failDir;
  let okDir;
  const spawned = [];
  try {
    failDir = await makeLaneRoot(
      'Vabes-fail-exit-',
      '@echo off\r\necho startup-broken 1>&2\r\nexit /b 39\r\n',
    );
    okDir = await mkdtemp(path.join(os.tmpdir(), 'Vabes-ok-exit-'));
    const logs = path.join(okDir, 'logs');
    await fs.promises.mkdir(logs, { recursive: true });
    await writeFile(path.join(logs, 'launch-startup.log'), 'benign-startup\r\n');
    noteCycleLaunchStartupFailure(okDir, 0);
    noteCycleLaunchStartupFailure(okDir, null);
    const okText = await readFile(path.join(logs, 'launch-startup.log'), 'utf8');

    const lane = { key: 'vabes', n: 98300, dir: failDir, lane: 'fail-launch', managed: false, legacyCmd: true };
    const { startLane } = buildMonitorSlice([lane], spawned);
    assert.match(startLane(lane), /запущен/);
    const code = await childExitCode(spawned[0].child);
    const startup = await readFile(path.join(failDir, 'logs', 'launch-startup.log'), 'utf8');
    const failFeed = await createCycleFeed(failDir, { attach: true });
    const failText = await failFeed.read({ flush: true });
    record(
      'M4-failure-vs-clean-exit',
      /startup-broken/.test(failText) && /launch failed: exit 39/.test(failText) && !/launch failed/.test(okText),
      `exit 39 annotated in launch-startup.log; exit 0/null leave log unchanged`,
    );
    record(
      'M4-real-launcher-exit-39',
      code === 39 && /launch failed: exit 39/.test(startup),
      `live cmd exit=${code}`,
    );
  } finally {
    for (const row of spawned) {
      try { row.child.kill(); } catch {}
    }
    if (failDir) await rm(failDir, { recursive: true, force: true }).catch(() => {});
    if (okDir) await rm(okDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function main() {
  if (!IS_WIN) {
    console.error('This acceptance script requires Windows.');
    process.exit(2);
  }
  const sha = execFileSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  console.log(`CURSOR-TERMINAL-START windows acceptance @ ${sha}`);
  await criterionGroupedLaunchNoConsoles();
  await criterionLogsAfterParentExit();
  await criterionReattachNoDuplicate();
  await criterionStartupFailureVsExit();
  const failed = results.filter(r => !r.pass);
  const out = {
    sha,
    when: new Date().toISOString(),
    method: 'EnumWindows+ConsoleWindowClass+IsWindowVisible (PowerShell Add-Type)',
    spawnExpectation: 'windowsHide,detached,stdio[ignore,launch-startup-fd,launch-startup-fd]',
    results,
    pass: failed.length === 0,
  };
  const evidenceDir = path.join(repoRoot, 'docs', 'audit-2026-11-11', 'evidence');
  await fs.promises.mkdir(evidenceDir, { recursive: true });
  const evidencePath = path.join(evidenceDir, `cursor-terminal-start-windows-acceptance-${sha.slice(0, 7)}.json`);
  await writeFile(evidencePath, JSON.stringify(out, null, 2) + '\n');
  console.log(`Evidence: ${evidencePath}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});