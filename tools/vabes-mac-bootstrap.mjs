#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn as rawSpawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { probeBoardStatus } from '../app/lib/monitor-single-instance.mjs';

export const BASELINE_REF = '5f97c9c01271607285f67fd26a45d0251ef41116';
export const BASELINE_BRANCH = 'baseline/primary-20261118-2200';

export function assertDarwin(platform = process.platform) {
  if (platform !== 'darwin') {
    const err = new Error('vabes-mac-bootstrap launch requires macOS (darwin)');
    err.code = 'EBOOTSTRAP_PLATFORM';
    throw err;
  }
}

export function validateSmokePort(port) {
  const n = Number(port);
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    const err = new Error(`invalid smoke port: ${port}`);
    err.code = 'EBOOTSTRAP_PORT';
    throw err;
  }
  return n;
}

export function buildZeroLaneFixture(port) {
  validateSmokePort(port);
  return {
    _comment: 'Disposable Mac smoke fixture; zero lanes and projects.',
    port,
    lanes: [],
    projects: {},
    locks: { machineSlotsDir: '.vabes-smoke/locks' },
    disk: '/',
    pult: '.vabes-smoke/pult',
    telegramDir: '.vabes-smoke/telegram',
    apps: [],
  };
}

export function prepareSmokeLayout(scratchRoot, port) {
  const n = validateSmokePort(port);
  const root = path.resolve(scratchRoot);
  fs.mkdirSync(root, { recursive: true });
  const logs = path.join(root, 'logs');
  const owl = path.join(root, 'owl');
  const pult = path.join(root, 'pult');
  const telegram = path.join(root, 'telegram');
  const locks = path.join(root, 'locks');
  for (const d of [logs, owl, pult, telegram, locks]) {
    fs.mkdirSync(d, { recursive: true });
  }
  const fixture = buildZeroLaneFixture(n);
  fixture.pult = pult;
  fixture.telegramDir = telegram;
  fixture.locks.machineSlotsDir = locks;
  const lanesFile = path.join(root, 'lanes-smoke.json');
  fs.writeFileSync(lanesFile, `${JSON.stringify(fixture, null, 2)}\n`, 'utf8');
  const projectsFile = path.join(root, 'projects.json');
  fs.writeFileSync(projectsFile, '{}\n', 'utf8');
  return {
    scratchRoot: root,
    lanesFile,
    projectsFile,
    monitorLog: path.join(logs, 'loops-monitor-server.log'),
    logsRoot: logs,
    owlDir: owl,
    port: n,
    fixture,
  };
}

export function buildMonitorSmokeEnv(layout) {
  return {
  ...process.env,
    VABES_LANES_FILE: layout.lanesFile,
    LOOPS_MONITOR_PORT: String(layout.port),
    LOGS_ROOT: layout.logsRoot,
    LOOPS_MONITOR_LOG: layout.monitorLog,
    VABES_PROJECTS_FILE: layout.projectsFile,
    VABES_OWL_DIR: layout.owlDir,
  };
}

export function resolveRepoRoot(fromDir = path.dirname(fileURLToPath(import.meta.url))) {
  return path.resolve(fromDir, '..');
}

export function monitorEntryPath(repoRoot = resolveRepoRoot()) {
  return path.join(path.resolve(repoRoot), 'app', 'monitor.mjs');
}

export async function launchMonitorForeground({
  repoRoot,
  layout,
  probe = probeBoardStatus,
  spawnImpl = rawSpawn,
  platform = process.platform,
} = {}) {
  assertDarwin(platform);
  const root = repoRoot ?? resolveRepoRoot();
  const alive = await probe(layout.port);
  if (alive) {
    const err = new Error(`port ${layout.port} already serves a healthy board`);
    err.code = 'EBOOTSTRAP_PORT_BUSY';
    throw err;
  }
  const entry = monitorEntryPath(root);
  const child = spawnImpl(process.execPath, [entry], {
    env: buildMonitorSmokeEnv(layout),
    stdio: 'inherit',
    cwd: path.dirname(entry),
  });
  return child;
}

async function main() {
  const { values } = parseArgs({
    options: {
      prepare: { type: 'string' },
      port: { type: 'string', default: '17090' },
      launch: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    allowPositionals: false,
  });
  if (values.help) {
    console.log('Usage: vabes-mac-bootstrap.mjs --prepare <scratchRoot> [--port 17090]');
    console.log('       vabes-mac-bootstrap.mjs --prepare <scratchRoot> --launch   (macOS owner-present)');
    process.exit(0);
  }
  if (!values.prepare) {
    console.error('Provide --prepare <scratchRoot>');
    process.exit(2);
  }
  const layout = prepareSmokeLayout(values.prepare, values.port);
  const out = {
    baselineRef: BASELINE_REF,
    baselineBranch: BASELINE_BRANCH,
    ...layout,
    monitorEntry: monitorEntryPath(),
    envKeys: ['VABES_LANES_FILE', 'LOOPS_MONITOR_PORT', 'LOGS_ROOT', 'LOOPS_MONITOR_LOG', 'VABES_PROJECTS_FILE', 'VABES_OWL_DIR'],
  };
  console.log(JSON.stringify(out, null, 2));
  if (values.launch) {
    const child = await launchMonitorForeground({ layout });
    const stop = () => {
      if (!child.killed) child.kill('SIGTERM');
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    await new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('exit', (code, signal) => {
        if (code === 0 || signal === 'SIGTERM') resolve();
        else reject(new Error(`monitor exited ${code ?? signal}`));
      });
    });
  }
}

const cliEntry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (cliEntry && import.meta.url === cliEntry) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(typeof e.code === 'number' && e.code > 0 && e.code < 256 ? e.code : 1);
  });
}