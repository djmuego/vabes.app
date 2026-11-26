import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createArchitectProviderHealthStore,
  buildFailoverProviderOrder,
} from './architect-provider-health.mjs';

test('health file survives simulated restart', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-health-'));
  let now = 1_000_000;
  const storeA = createArchitectProviderHealthStore({
    owlDir: dir,
    now: () => now,
    probe: () => ({ ok: true, executable: 'claude.exe' }),
  });
  storeA.recordFailure('codex', { class: 'limit', retryAt: '2026-11-17T06:15:00+07:00', at: now });
  const storeB = createArchitectProviderHealthStore({
    owlDir: dir,
    now: () => now,
    probe: () => ({ ok: true, executable: 'claude.exe' }),
  });
  storeB.loadFromDisk();
  assert.equal(storeB.getState().providers.codex.lastFailure.class, 'limit');
  assert.ok(storeB.getState().providers.codex.blockedUntil);
});

test('three timeout failures block provider for five minutes', () => {
  let now = 5_000_000;
  const store = createArchitectProviderHealthStore({
    owlDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-health-')),
    now: () => now,
    probe: () => ({ ok: true }),
  });
  store.recordFailure('cursor', { class: 'timeout', at: now });
  assert.equal(store.isAvailable('cursor', now), true);
  store.recordFailure('cursor', { class: 'timeout', at: now + 1 });
  assert.equal(store.isAvailable('cursor', now + 1), true);
  store.recordFailure('cursor', { class: 'timeout', at: now + 2 });
  assert.equal(store.isAvailable('cursor', now + 2), false);
  assert.equal(store.isAvailable('cursor', now + 2 + 5 * 60 * 1000), true);
});

test('buildFailoverProviderOrder puts requested first', () => {
  const order = buildFailoverProviderOrder({ requested: 'cursor', order: ['claude', 'cursor', 'codex'] });
  assert.deepEqual(order, ['cursor', 'claude', 'codex']);
});

test('publicProjection omits lastFailure detail', () => {
  const store = createArchitectProviderHealthStore({
    owlDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-health-')),
    now: () => 9_000_000,
    probe: () => ({ ok: true }),
  });
  store.recordFailure('codex', {
    class: 'limit',
    retryAt: '2026-11-17T07:15:00+08:00',
    detail: 'ERROR: limit line only',
    at: 9_000_000,
  });
  const pub = store.publicProjection().providers.codex;
  assert.equal(pub.lastFailure.class, 'limit');
  assert.equal(pub.lastFailure.retryAt, '2026-11-17T07:15:00+08:00');
  assert.ok(!('detail' in (pub.lastFailure || {})));
  const full = store.projection().providers.codex;
  assert.equal(full.lastFailure.detail, 'ERROR: limit line only');
});