import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hubVerificationDirectory, recordHubVerificationEvent } from '../../../app/lib/hub-verification-events.mjs';

const DEFAULT_SOURCE = fileURLToPath(new URL('../', import.meta.url));
const ROOT_INPUTS = ['index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json', 'vite.config.ts'];
const SHARED_INPUTS = ['app/mascot/hand-rig.js', 'app/mascot/team-art.js', 'app/lib/hub-verification-events.mjs'];
const sha = value => createHash('sha256').update(value).digest('hex');

function listFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(file) : entry.isFile() ? [file] : [];
  });
}

function inputRevision(sourceDir, repoRoot) {
  const files = [
    ...ROOT_INPUTS.map(file => path.join(sourceDir, file)),
    ...SHARED_INPUTS.map(file => path.join(repoRoot, file)),
    ...listFiles(path.join(sourceDir, 'src')),
    ...listFiles(path.join(sourceDir, 'scripts')),
  ];
  const inputs = files.sort().map(file => [path.relative(repoRoot, file).split(path.sep).join('/'), sha(fs.readFileSync(file))]);
  return sha(JSON.stringify(inputs));
}

function artifactHash(file) {
  const bytes = fs.readFileSync(file);
  if (!bytes.length) throw new Error('Hub build produced an empty artifact');
  return sha(bytes);
}

export function runHubVerification(mode, { sourceDir = DEFAULT_SOURCE, run = spawnSync, now = Date.now } = {}) {
  if (mode !== 'build' && mode !== 'test') throw new Error('Use build or test');
  const repoRoot = path.resolve(sourceDir, '..', '..');
  const revision = inputRevision(sourceDir, repoRoot);
  const node = args => {
    const result = run(process.execPath, args, { cwd: sourceDir, stdio: 'inherit', windowsHide: true });
    if (result.error) throw result.error;
    return result.status ?? 1;
  };

  let evidence;
  if (mode === 'build') {
    const dist = path.join(sourceDir, 'dist/index.html');
    const previous = fs.statSync(dist, { bigint: true, throwIfNoEntry: false });
    for (const step of [['node_modules/typescript/bin/tsc', '-b', '--noEmit'], ['node_modules/vite/bin/vite.js', 'build']]) {
      const status = node(step);
      if (status) return status;
    }
    const produced = fs.statSync(dist, { bigint: true });
    if (previous && previous.ino === produced.ino && previous.ctimeNs === produced.ctimeNs && previous.mtimeNs === produced.mtimeNs) {
      throw new Error('Hub build did not refresh the expected artifact');
    }
    const artifactSha256 = artifactHash(dist);
    if (revision !== inputRevision(sourceDir, repoRoot)) throw new Error('Hub inputs changed during build');
    const status = node(['scripts/ship.cjs']);
    if (status) return status;
    if (artifactHash(path.join(repoRoot, 'hub/index.html')) !== artifactSha256) throw new Error('Shipped Hub differs from the build artifact');
    evidence = { artifactSha256 };
  } else {
    const testFiles = fs.readdirSync(path.join(sourceDir, 'scripts'), { withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith('.test.mjs'))
      .map(entry => 'scripts/' + entry.name)
      .sort();
    if (!testFiles.length) throw new Error('Required Hub suite has no tests');
    const status = node(['--test', ...testFiles]);
    if (status) return status;
    evidence = { suite: 'hub-required' };
  }

  if (revision !== inputRevision(sourceDir, repoRoot)) throw new Error('Hub inputs changed during verification');
  const kind = mode === 'build' ? 'system.build.passed' : 'system.tests.passed';
  recordHubVerificationEvent(hubVerificationDirectory(repoRoot), { kind, revision, evidence }, now());
  return 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    process.exitCode = runHubVerification(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

