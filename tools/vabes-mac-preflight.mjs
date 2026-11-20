import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const require = createRequire(new URL('package.json', root));
const lockFields = ['machineSlotsDir', 'lunaReleaseLock', 'lunaStandLock'];
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isPosixPath = value => typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');
const isWindowsLauncher = value => typeof value === 'string' && /(?:^[a-z]:[\\/]|^\\\\|^%[^%]+%|\.(?:ps1|cmd|bat|vbs)$)/i.test(value);

export function createFixtureConfig(directory, port = 17990) {
  if (!isPosixPath(directory) || posix.normalize(directory) === '/') throw new Error('Expected a disposable absolute POSIX directory');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Expected an unprivileged TCP port');
  return {
    port,
    lanes: [],
    projects: {},
    apps: [],
    locks: {
      machineSlotsDir: posix.join(directory, 'slots'),
      lunaReleaseLock: posix.join(directory, 'release.lock'),
      lunaStandLock: posix.join(directory, 'stand.lock'),
    },
    disk: directory,
    pult: posix.join(directory, 'launchers'),
    telegramDir: posix.join(directory, 'telegram'),
  };
}

export function inspectConfig(config) {
  if (!isRecord(config)) return { issues: ['invalid-config-object'], lanes: 0, windowsLanes: 0 };
  const issues = [];
  const lanes = Array.isArray(config.lanes) ? config.lanes : [];
  const windowsLanes = lanes.filter(lane => isWindowsLauncher(lane?.dir) || isWindowsLauncher(lane?.launcher)).length;
  if (!Array.isArray(config.lanes)) issues.push('invalid-lanes');
  if (!isRecord(config.projects)) issues.push('invalid-projects');
  if (!Array.isArray(config.apps)) issues.push('invalid-apps');
  if (!Number.isInteger(config.port) || config.port < 1024 || config.port > 65535) issues.push('invalid-port');
  for (const field of lockFields) if (!isPosixPath(config.locks?.[field])) issues.push(`locks.${field}:posix-path-required`);
  for (const field of ['disk', 'pult', 'telegramDir']) if (!isPosixPath(config[field])) issues.push(`${field}:posix-path-required`);
  if (windowsLanes) issues.push('windows-lane-paths');
  return { issues, lanes: lanes.length, windowsLanes };
}

function main(args) {
  if (args[0] === '--fixture' && (args.length === 2 || args.length === 3)) {
    console.log(JSON.stringify(createFixtureConfig(args[1], args.length === 3 ? Number(args[2]) : undefined), null, 2));
    return;
  }
  if (args.length && !(args.length === 2 && args[0] === '--check')) {
    throw new Error('Use --fixture <absolute-posix-directory> [port] or --check <lanes.json>');
  }
  const config = JSON.parse(readFileSync(args[1] ?? new URL('app/lanes.json', root), 'utf8'));
  const node24 = Number(process.versions.node.split('.')[0]) >= 24;
  const macHost = process.platform === 'darwin' && ['arm64', 'x64'].includes(process.arch);
  const lockfile = existsSync(new URL('package-lock.json', root));
  let ptyModule = 'not-tested';
  if (macHost && node24) {
    try { ptyModule = typeof require('node-pty').spawn === 'function' ? 'imported' : 'unavailable'; }
    catch { ptyModule = 'unavailable'; }
  }
  const configResult = inspectConfig(config);
  const preflightPassed = macHost && node24 && lockfile && ptyModule === 'imported' && configResult.issues.length === 0;
  console.log(JSON.stringify({ platform: process.platform, arch: process.arch, node24, lockfile, ptyModule, config: configResult, preflightPassed }, null, 2));
  if (!preflightPassed) process.exitCode = 2;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error instanceof SyntaxError ? 'Invalid JSON configuration' : error.code ?? error.message); process.exitCode = 2; }
}
