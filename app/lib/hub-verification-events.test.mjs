import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createHash, randomUUID } from 'node:crypto';
import {
  hubVerificationDirectory, readHubVerificationEvents, recordHubVerificationEvent,
} from './hub-verification-events.mjs';
import { runHubVerification } from '../../hub/source/scripts/verify-with-receipt.mjs';

const NOW = Date.UTC(2026, 10, 10);
const REVISION = 'a'.repeat(64);
const BUILD = 'system.build.passed';
const TESTS = 'system.tests.passed';
const SUITE = { suite: 'hub-required' };

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-hub-receipt-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const put = (relative, content = 'fixture') => {
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };
  return { root, put, directory: hubVerificationDirectory(root), sourceDir: path.join(root, 'hub/source') };
}

function hubFixture(t) {
  const setup = fixture(t);
  for (const file of ['index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json', 'vite.config.ts', 'src/App.tsx', 'scripts/a.test.mjs', 'scripts/z.test.mjs', 'scripts/helper.mjs']) {
    setup.put('hub/source/' + file);
  }
  for (const file of ['app/mascot/hand-rig.js', 'app/mascot/team-art.js', 'app/lib/hub-verification-events.mjs']) setup.put(file);
  return setup;
}

test('receipt reader keeps only strict recent records and uses stable IDs', t => {
  const { directory } = fixture(t);
  assert.deepEqual(readHubVerificationEvents(directory, NOW), []);
  const good = recordHubVerificationEvent(directory, { kind: BUILD, revision: REVISION, evidence: { artifactSha256: 'b'.repeat(64) } }, NOW - 20);
  const newer = recordHubVerificationEvent(directory, { kind: TESTS, revision: REVISION, evidence: SUITE }, NOW - 10);
  const invalid = [
    { completedAt: NOW + 1 },
    { completedAt: NOW - 601_000 },
    { evidence: { artifactSha256: 'a' } },
    { kind: 'system.build.failed' },
    { projectKey: 'other' },
    { revision: 'bad' },
    { id: randomUUID() },
    { detail: 'should never be delivered' },
    { evidence: { suite: 'hub-required' } },
    { evidence: { artifactSha256: 'a'.repeat(2000) } },
  ];
  for (const overrides of invalid) {
    const id = randomUUID();
    const completedAt = overrides.completedAt ?? NOW;
    fs.writeFileSync(path.join(directory, completedAt + '-' + id + '.json'), JSON.stringify({
      ...good, id, completedAt, ...overrides,
    }));
  }
  assert.deepEqual(readHubVerificationEvents(directory, NOW), [good, newer]);
  assert.deepEqual(readHubVerificationEvents(directory, NOW), [good, newer]);
  assert.throws(() => recordHubVerificationEvent(directory, { kind: TESTS, revision: REVISION, evidence: { suite: 'partial' } }, NOW), /Invalid Hub/);
});

test('producer prunes old receipts and retains the most recent forty', t => {
  const { directory } = fixture(t);
  const event = { kind: TESTS, revision: REVISION, evidence: SUITE };
  recordHubVerificationEvent(directory, event, NOW - 700_000);
  const expected = [];
  for (let index = 0; index < 45; index++) expected.push(recordHubVerificationEvent(directory, event, NOW + index));
  assert.equal(fs.readdirSync(directory).length, 40);
  assert.deepEqual(readHubVerificationEvents(directory, NOW + 45), expected.slice(-40));
});

test('build verifies the produced and shipped bytes and test selects the full Hub suite', t => {
  const { directory, sourceDir, put } = hubFixture(t);
  const body = '<!doctype html><title>isolated fixture</title>';
  const calls = [];
  const run = (file, args, options) => {
    assert.equal(file, process.execPath);
    assert.equal(options.cwd, sourceDir);
    assert.equal(options.windowsHide, true);
    calls.push(args);
    if (args[0].endsWith('vite.js')) put('hub/source/dist/index.html', body);
    if (args[0] === 'scripts/ship.cjs') put('hub/index.html', body);
    return { status: 0 };
  };
  assert.equal(runHubVerification('build', { sourceDir, run, now: () => NOW - 10 }), 0);
  assert.equal(runHubVerification('test', { sourceDir, run, now: () => NOW }), 0);
  assert.deepEqual(calls, [
    ['node_modules/typescript/bin/tsc', '-b', '--noEmit'],
    ['node_modules/vite/bin/vite.js', 'build'],
    ['scripts/ship.cjs'],
    ['--test', 'scripts/a.test.mjs', 'scripts/z.test.mjs'],
  ]);
  const events = readHubVerificationEvents(directory, NOW);
  assert.equal(events.length, 2);
  assert.deepEqual(events.map(event => event.kind), [BUILD, TESTS]);
  assert.equal(events[0].revision, events[1].revision);
  assert.notEqual(events[0].id, events[1].id);
  assert.equal(events[0].evidence.artifactSha256, createHash('sha256').update(body).digest('hex'));
  assert.deepEqual(events[1].evidence, SUITE);
});

test('failed, changed-input and unverified artifact runs leave no success receipts', t => {
  const { directory, sourceDir, put } = hubFixture(t);
  const now = () => NOW;
  const calls = [];
  const failure = (_file, args) => { calls.push(args[0]); return { status: 7 }; };
  assert.equal(runHubVerification('build', { sourceDir, run: failure, now }), 7);
  assert.deepEqual(calls, ['node_modules/typescript/bin/tsc']);
  assert.equal(runHubVerification('test', { sourceDir, run: () => ({ status: null, signal: 'SIGTERM' }), now }), 1);
  assert.throws(() => runHubVerification('test', { sourceDir, run: () => {
    put('hub/source/src/App.tsx', 'changed while tests ran');
    return { status: 0 };
  }, now }), /inputs changed/);
  assert.throws(() => runHubVerification('build', { sourceDir, run: () => ({ status: 0 }), now }), /ENOENT/);
  put('hub/source/dist/index.html', 'old artifact');
  assert.throws(() => runHubVerification('build', { sourceDir, run: () => ({ status: 0 }), now }), /did not refresh/);
  assert.throws(() => runHubVerification('build', { sourceDir, run: (_file, args) => {
    if (args[0].endsWith('vite.js')) put('hub/source/dist/index.html', 'new artifact');
    if (args[0] === 'scripts/ship.cjs') put('hub/index.html', 'different artifact');
    return { status: 0 };
  }, now }), /differs from the build artifact/);
  assert.deepEqual(readHubVerificationEvents(directory, NOW), []);
});

