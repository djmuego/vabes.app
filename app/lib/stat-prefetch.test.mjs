import test from 'node:test';
import assert from 'node:assert/strict';
import { createStatPrefetch } from './stat-prefetch.mjs';

function fixture() {
  let clock = 1000; const disk = new Map([['a', { size: 1 }], ['b', { size: 2 }]]); const calls = { sync: 0, async: 0 };
  const p = createStatPrefetch({
    maxAgeMs: 500, now: () => clock,
    statSync: (f) => { calls.sync++; return disk.get(f); },
    stat: async (f) => { calls.async++; if (!disk.has(f)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' }); return disk.get(f); },
  });
  return { p, disk, calls, tick: (ms) => { clock += ms; } };
}

test('stats come from the async snapshot within maxAgeMs and from a sync stat otherwise', async () => {
  const { p, disk, calls, tick } = fixture();
  assert.equal(p.statSync('a').size, 1); assert.equal(p.statSync('missing'), undefined); assert.equal(calls.sync, 2);
  disk.set('a', { size: 10 });
  await p.prefetch(); assert.equal(calls.async, 2, 'only the recorded paths are prefetched');
  p.use(() => {
    assert.equal(p.statSync('a').size, 10); assert.equal(p.statSync('missing'), undefined); assert.equal(calls.sync, 2);
    assert.equal(p.statSync('b').size, 2); assert.equal(calls.sync, 3, 'a path outside the snapshot falls back to a sync stat');
  });
  disk.set('a', { size: 20 });
  assert.equal(p.statSync('a').size, 20, 'outside use() the snapshot is never used'); assert.equal(calls.sync, 4);
  tick(501);
  assert.equal(p.use(() => p.statSync('a').size), 20, 'a stale snapshot is not used'); assert.equal(calls.sync, 5);
});

test('concurrent prefetches share one round; bad paths are ignored', async () => {
  const { p, calls } = fixture();
  p.statSync('a'); p.statSync(null); p.statSync('');
  const one = p.prefetch(); const two = p.prefetch();
  assert.equal(one, two); await one; assert.equal(calls.async, 1);
  await p.prefetch(); assert.equal(calls.async, 1, 'nothing was asked since: nothing to fetch');
  p.statSync('a'); await p.prefetch(); assert.equal(calls.async, 2, 'a path answered from the snapshot is re-fetched next round');
});

test('a file missing from an incomplete snapshot is still found', async () => {
  const { p, calls } = fixture();
  p.statSync('a');
  await p.prefetch();
  p.use(() => {
    assert.equal(p.statSync('b').size, 2);
  });
  assert.equal(calls.sync >= 1, true);
});

test('a sync stat that throws reads as missing', () => {
  const p = createStatPrefetch({ statSync: () => { throw new Error('EPERM'); } });
  assert.equal(p.statSync('x'), undefined);
});
