import test from 'node:test';
import assert from 'node:assert/strict';
import { createCoreStartup } from './core-startup.mjs';

const startedAt = 10_000;
const child = { pid: 42, startedAt };
const status = { version: '7.2.1', started: startedAt + 40, projects: [], lanes: [] };
const owner = { pid: 24 };

function fixture(overrides = {}) {
  const calls = [];
  const dependencies = {
    tryLock: () => () => {},
    readStatus: () => null,
    inspect: () => ({ state: 'free' }),
    spawn: () => child,
    waitForReady: () => ({ state: 'ready', listenerPid: child.pid, status }),
    stop: () => {},
    ...overrides,
  };
  const adapters = Object.fromEntries(Object.entries(dependencies).map(([name, fn]) => [
    name, (...args) => {
      calls.push([name, ...args]);
      return fn(...args);
    },
  ]));
  return { calls, start: createCoreStartup({ ...adapters, now: () => startedAt + 500 }) };
}

test('returns already running only for a healthy, verified core', async () => {
  let released = 0;
  const { start, calls } = fixture({
    inspect: () => ({ state: 'core', owner }),
    readStatus: () => status,
    tryLock: () => () => { released++; },
  });
  assert.deepEqual(await start(), { ok: true, status: 'already-running', version: status.version, started: status.started });
  assert.deepEqual(calls, [['tryLock'], ['inspect'], ['readStatus', owner]]);
  assert.equal(released, 1);
});

test('preserves existing unresponsive and foreign processes and fails closed on uncertain inspection', async () => {
  for (const [occupancy, state, reason] of [
    [{ state: 'core', owner }, 'busy', 'core-present'],
    [{ state: 'core' }, 'failed', 'occupancy-unverified'],
    [{ state: 'occupied' }, 'failed', 'port-occupied'],
    [{ state: 'unknown' }, 'failed', 'occupancy-unverified'],
    [undefined, 'failed', 'occupancy-unverified'],
  ]) {
    const { start, calls } = fixture({
      inspect: () => occupancy,
      readStatus: () => occupancy?.owner ? null : status,
    });
    assert.deepEqual(await start(), { ok: false, status: state, reason });
    assert.deepEqual(calls.map(([name]) => name), [
      'tryLock', 'inspect', ...(occupancy?.owner ? ['readStatus'] : []),
    ]);
  }
});

test('preserves a verified existing process when its status is incomplete', async () => {
  const { start, calls } = fixture({
    readStatus: () => ({ version: status.version }),
    inspect: () => ({ state: 'core', owner }),
  });
  assert.deepEqual(await start(), { ok: false, status: 'busy', reason: 'core-present' });
  assert.ok(!calls.some(([name]) => name === 'spawn'));
});

test('reports ready only after one fixed spawn and matching child readiness', async () => {
  const { start, calls } = fixture();
  assert.deepEqual(await start(), { ok: true, status: 'started', pid: child.pid, version: status.version, started: status.started });
  assert.deepEqual(calls, [['tryLock'], ['inspect'], ['spawn'], ['waitForReady', child]]);
});

test('overlapping requests and a lock held by another instance cannot launch a second core', async () => {
  let releaseReadiness;
  const ready = new Promise(resolve => { releaseReadiness = resolve; });
  const first = fixture({ waitForReady: () => ready });
  const pending = first.start();
  const expected = { ok: false, status: 'busy', reason: 'startup-in-progress' };
  assert.deepEqual(await first.start(), expected);
  const other = fixture({ tryLock: () => null });
  assert.deepEqual(await other.start(), expected);
  assert.deepEqual(other.calls, [['tryLock']]);
  releaseReadiness({ state: 'ready', listenerPid: child.pid, status });
  assert.equal((await pending).status, 'started');
  assert.equal(first.calls.filter(([name]) => name === 'spawn').length, 1);
});

test('cleans up only the original child on timeout, a mismatched listener, or unverified readiness', async () => {
  for (const [readiness, reason] of [
    [{ state: 'timeout' }, 'readiness-timeout'],
    [{ state: 'owner-mismatch' }, 'listener-mismatch'],
    [{ state: 'ready', listenerPid: 99, status }, 'listener-mismatch'],
    [{ state: 'ready', status }, 'listener-mismatch'],
    [{ state: 'ready', listenerPid: child.pid, status: { ...status, started: 100 } }, 'readiness-unverified'],
    [{ state: 'ready', listenerPid: child.pid, status: { ...status, started: 100_000 } }, 'readiness-unverified'],
  ]) {
    const { start, calls } = fixture({ waitForReady: () => readiness });
    assert.deepEqual(await start(), { ok: false, status: 'failed', reason });
    assert.equal(calls.at(-1)[0], 'stop');
    assert.equal(calls.at(-1)[1], child);
  }
});

test('returns child-exited without stopping a process or treating the launch as healthy', async () => {
  const { start, calls } = fixture({ waitForReady: () => ({ state: 'exited' }) });
  assert.deepEqual(await start(), { ok: false, status: 'failed', reason: 'child-exited' });
  assert.equal(calls.at(-1)[0], 'waitForReady');
});

test('holds the startup guard and shared lock until child cleanup completes', async () => {
  let markCleanupStarted;
  let finishCleanup;
  let released = false;
  const cleanupStarted = new Promise(resolve => { markCleanupStarted = resolve; });
  const cleanup = new Promise(resolve => { finishCleanup = resolve; });
  const { start } = fixture({
    tryLock: () => () => { released = true; },
    waitForReady: () => ({ state: 'timeout' }),
    stop: () => { markCleanupStarted(); return cleanup; },
  });
  const first = start();
  await cleanupStarted;
  assert.equal(released, false);
  assert.equal((await start()).status, 'busy');
  finishCleanup();
  assert.equal((await first).reason, 'readiness-timeout');
  assert.equal(released, true);
});

test('isolates adapter errors, releases the lock and permits a later retry', async () => {
  const throws = () => { throw new Error('private diagnostic'); };
  for (const [adapter, reason] of [
    ['tryLock', 'lock-unavailable'],
    ['readStatus', 'status-probe-failed'],
    ['inspect', 'occupancy-check-failed'],
    ['spawn', 'spawn-failed'],
    ['waitForReady', 'readiness-check-failed'],
  ]) {
    let released = 0;
    let failedOnce = false;
    const retry = {
      tryLock: () => () => { released++; },
      inspect: () => ({ state: 'free' }),
      readStatus: () => status,
      spawn: () => child,
      waitForReady: () => ({ state: 'ready', listenerPid: child.pid, status }),
    };
    const dependencies = {
      tryLock: retry.tryLock,
      ...(adapter === 'readStatus' ? { inspect: () => ({ state: 'core', owner }) } : {}),
      [adapter]: () => {
        if (!failedOnce) {
          failedOnce = true;
          throws();
        }
        return retry[adapter]();
      },
    };
    const { start, calls } = fixture(dependencies);
    assert.deepEqual(await start(), { ok: false, status: 'failed', reason });
    assert.equal(released, adapter === 'tryLock' ? 0 : 1);
    assert.equal(calls.some(([name]) => name === 'stop'), adapter === 'waitForReady');
    assert.equal((await start()).status, adapter === 'readStatus' ? 'already-running' : 'started');
  }
});

test('reports cleanup and lock release failures without discarding the original outcome', async () => {
  const reject = () => Promise.reject(new Error('private diagnostic'));
  const { start } = fixture({
    tryLock: () => reject,
    waitForReady: () => ({ state: 'timeout' }),
    stop: reject,
  });
  assert.deepEqual(await start(), {
    ok: false, status: 'failed', reason: 'readiness-timeout', cleanupFailed: true, lockReleaseFailed: true,
  });
});

