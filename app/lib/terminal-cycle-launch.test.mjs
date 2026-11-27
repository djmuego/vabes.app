import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { PassThrough } from 'node:stream';
import vm from 'node:vm';
import { captureCycleProcessOutput } from './terminal-cycle-feed.mjs';
import { terminalCycleLaunch, terminalCycleScript, terminalCycleSupportsOnce } from './terminal-cycle-launch.mjs';
import { parentOfCodeRoot } from './paths.mjs';

const fixtureNodeToolDir = path.resolve('fixture', 'node-v24.20.0-win-x64');

const source = fs.readFileSync(new URL('../monitor.mjs', import.meta.url), 'utf8');
function codeBetween(from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end);
}

const projects = ['vabes', 'luna', 'webmoon', 'redhub', 'pulsatoria'];
const configured = projects.map((key, index) => ({ key, n: index + 16, dir: path.resolve('cycle fixtures', key), lane: key }));
const marker = "$env:VABES_LOOP_ONCE -eq '1'";
const managed = { key: 'vabes', n: 1001, dir: path.resolve('cycle fixtures', 'managed'), lane: 'managed', managed: true };
const imported = { key: 'redhub', n: 1002, dir: path.resolve('cycle fixtures', 'imported'), lane: 'imported', imported: true };

function fixture() {
  const lanes = [...configured, managed, imported];
  const files = new Map(lanes.map(lane => [path.join(lane.dir, 'cursor-loop.ps1'), marker]));
  const custom = path.join(imported.dir, 'custom.ps1');
  files.set(custom, marker);
  const controls = { active: new Set(), guard: new Set(), spawnError: false, beforeSnapshot: () => {} };
  const spawned = [], logUpdates = new Map();
  const proc = { execPath: path.resolve('fixture', 'node.exe'), env: { Path: 'old-bin', VABES_LOOP_ONCE: 'old' } };
  const context = {
    Date, path, process: proc, IS_WIN: true, here: path.resolve('fixture'),
    parentOfCodeRoot,
    vabesPaths: {
      codeRoot: path.resolve('fixture', 'app'),
      toolDirs: [fixtureNodeToolDir],
      logsDir: path.resolve('fixture', 'logs'),
      owlDir: path.resolve('fixture', 'owl'),
    },
    fs: {
      existsSync: file => files.has(file) || file.includes('node-v24.20.0-win-x64'),
      unlinkSync: file => files.delete(file),
      writeFileSync(file, value, options) { if (options?.flag === 'wx' && files.has(file)) throw new Error('exists'); files.set(file, value); },
      promises: { readFile: async file => files.get(file) || '' },
    },
    setTimeout: () => ({ unref() {} }),
    cfg: { lanes },
    launcherOf: lane => lane.imported ? custom : null,
    laneProcs: lane => controls.active.has(lane.n) ? [{}] : [],
    laneRunning: lane => controls.active.has(lane.n),
    pendingRestart: new Map(), parseLog: () => ({}),
    laneProviderLimit: lane => controls.guard.has(lane.n),
    readText: file => files.get(file) ?? null,
    mtimeOf: file => files.has(file) ? 1 : 0,
    maskSecrets: text => text.replaceAll('secret-fixture', '[SECRET]'),
    alive: pid => pid === 42,
    terminalCycleLaunch, terminalCycleScript, terminalCycleSupportsOnce, captureCycleProcessOutput,
    createCycleFeed: async directory => {
      await controls.beforeSnapshot();
      return { read: async () => logUpdates.get(directory) || '' };
    },
    spawn(cmd, args, opts) {
      if (controls.spawnError) throw new Error('fixture spawn error');
      const child = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough(), exitCode: null, unref() {} });
      spawned.push({ cmd, args, opts, child });
      return child;
    },
  };
  vm.createContext(context);
  const { terminalCycles: service, stopLane } = vm.runInContext(codeBetween('const launchingLanes = new Map();', 'function pauseLane(') +
    codeBetween('function terminalLaneActive(', 'const chatTerminal = createChatTerminal') +
    '({ terminalCycles, stopLane });', context);
  return { files, controls, spawned, service, stopLane, custom, logUpdates };
}

test('terminal routes both launch modes to each registered legacy project and reserves one-shot mode for the requested process', async () => {
  for (const mode of ['once', 'cycle']) {
    const fx = fixture();
    for (const lane of configured) {
      const listed = fx.service.list(lane.key).find(row => row.id === lane.n);
      assert.equal(listed.once, true);
      const result = await fx.service.open(lane.key, lane.n, mode);
      assert.equal(result.ok, true);
      const { cmd, args, opts } = fx.spawned.at(-1);
      assert.equal(path.basename(cmd), 'powershell.exe');
      assert.equal(args.at(-1), path.join(lane.dir, 'cursor-loop.ps1'));
      assert.equal(opts.cwd, lane.dir);
      assert.equal(opts.env.VABES_LOOP_ONCE, mode === 'once' ? '1' : undefined);
      assert.ok(opts.env.Path.toLowerCase().startsWith(fixtureNodeToolDir.toLowerCase()));
      assert.deepEqual([...opts.stdio], ['ignore', 'pipe', 'pipe']);
      assert.equal(await result.running(), true);
    }
  }
});

test('uses the managed --once switch and exact imported PowerShell entry', async () => {
  const fx = fixture();
  assert.equal((await fx.service.open(managed.key, managed.n, 'once')).ok, true);
  assert.equal(fx.spawned[0].args.at(-1), '--once');
  assert.equal(fx.spawned[0].opts.env.VABES_LOOP_ONCE, undefined);
  assert.equal((await fx.service.open(imported.key, imported.n, 'once')).ok, true);
  assert.equal(fx.spawned[1].args.at(-1), fx.custom);
});

test('guards wrong projects, active iterations and newly written STOP files after asynchronous preparation', async () => {
  const fx = fixture();
  const lane = configured[0];
  assert.equal((await fx.service.open('luna', lane.n, 'cycle')).error, 'cycle-unknown');
  fx.controls.active.add(lane.n);
  assert.equal((await fx.service.open(lane.key, lane.n, 'once')).error, 'cycle-active');
  const attach = await fx.service.open(lane.key, lane.n, 'cycle');
  assert.equal(attach.ok, true);
  assert.match(attach.message, /Подключено/);
  fx.controls.active.clear();
  const stop = path.join(lane.dir, 'STOP');
  fx.controls.beforeSnapshot = () => fx.files.set(stop, 'AUTO-STOP');
  assert.equal((await fx.service.open(lane.key, lane.n, 'cycle')).error, 'cycle-hold');
  assert.equal(fx.files.get(stop), 'AUTO-STOP');
  fx.files.delete(stop);
  fx.controls.beforeSnapshot = () => {};
  fx.controls.guard.add(lane.n);
  assert.equal((await fx.service.open(lane.key, lane.n, 'once')).error, 'cycle-limit');
  assert.equal(fx.spawned.length, 0);
});

test('a newer Stop supersedes terminal preparation even when STOP already exists', async () => {
  const lane = configured[0];
  const stop = path.join(lane.dir, 'STOP');
  for (const previous of [null, 'previous STOP']) {
    const fx = fixture();
    if (previous) fx.files.set(stop, previous);
    fx.controls.beforeSnapshot = () => fx.stopLane(lane);
    assert.equal((await fx.service.open(lane.key, lane.n, 'cycle')).error, 'cycle-start-cancelled');
    assert.match(fx.files.get(stop), previous ? /^previous STOP$/ : /^stop \(табло /);
    assert.equal(fx.spawned.length, 0);
    fx.controls.beforeSnapshot = () => {};
    assert.equal((await fx.service.open(lane.key, lane.n, 'once')).ok, true);
  }
});

test('an externally changed STOP survives a pending launch', async () => {
  const fx = fixture();
  const lane = configured[0];
  const stop = path.join(lane.dir, 'STOP');
  fx.controls.beforeSnapshot = () => fx.files.set(stop, 'external stop');
  assert.equal((await fx.service.open(lane.key, lane.n, 'once')).error, 'cycle-start-cancelled');
  assert.equal(fx.files.get(stop), 'external stop');
  assert.equal(fx.spawned.length, 0);
});

test('attach mode only follows an already running lane and never spawns', async () => {
  const fx = fixture();
  const lane = configured[0];
  assert.equal((await fx.service.open(lane.key, lane.n, 'attach')).error, 'cycle-not-active');
  assert.equal(fx.spawned.length, 0);
  fx.controls.active.add(lane.n);
  assert.equal((await fx.service.open(lane.key, lane.n, 'attach')).ok, true);
  assert.equal(fx.spawned.length, 0);
});

test('launcher diagnostics reach the terminal even before a log exists and an early error restores ordinary STOP', async () => {
  const fx = fixture();
  const lane = configured[0];
  const stop = path.join(lane.dir, 'STOP');
  fx.files.set(stop, 'stop by owner');
  const result = await fx.service.open(lane.key, lane.n, 'once');
  assert.equal(fx.files.has(stop), false);
  const { child } = fx.spawned[0];
  child.stdout.write(Buffer.from('2026-11-10T12:00:00 logged by loop\n'));
  child.stderr.write(Buffer.from('PowerShell failure secret-'));
  child.stderr.write(Buffer.from('fixture\n'));
  child.exitCode = 7;
  child.emit('close', 7, null);
  assert.equal(await result.running(), false);
  assert.equal(result.exitCode(), 7);
  assert.equal(await result.read({ flush: true }), 'PowerShell failure [SECRET]\r\n');
  assert.equal(fx.files.get(stop), 'stop by owner');
});

test('captured diagnostics and async cycle logs share the same session output', async () => {
  const fx = fixture();
  const lane = configured[0];
  const result = await fx.service.open(lane.key, lane.n, 'cycle');
  fx.spawned[0].child.stdout.write(Buffer.from('launch banner\n'));
  fx.logUpdates.set(lane.dir, 'iteration progress\r\n');
  assert.equal(await result.read({}), 'launch banner\r\niteration progress\r\n');
});

test('hidden Windows launcher preserves argv, both output streams and the real exit code', {
  skip: process.platform !== 'win32',
  timeout: 15000,
}, async () => {
  const cwd = await mkdtemp(path.join(os.tmpdir(), 'Vabes cycle fixture '));
  const script = path.join(cwd, 'cursor-loop.ps1');
  const powershell = path.join(process.env.SystemRoot || 'C:\\Windows',
    'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  try {
    await writeFile(script, "Write-Output ('once=' + $env:VABES_LOOP_ONCE)\n[Console]::Error.WriteLine('fixture stderr')\nexit 7\n");
    for (const runOnce of [false, true]) {
      const plan = terminalCycleLaunch({ dir: cwd }, { script, once: runOnce, env: process.env, toolDirs: [], powershell });
      const child = spawn(plan.cmd, plan.args, plan.opts);
      const read = captureCycleProcessOutput(child);
      const [code] = await once(child, 'close');
      const output = read();
      assert.equal(code, 7, output);
      assert.match(output, runOnce ? /once=1\r\n/ : /once=\r\n/);
      assert.match(output, /fixture stderr\r\n/);
    }
  } finally {
    await unlink(script).catch(error => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(cwd);
  }
});

