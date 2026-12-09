import test from 'node:test';
import assert from 'node:assert/strict';
import { createMonitorStatusCache } from './monitor-status-cache.mjs';

test('the cached JSON text is the serialized body and the ETag follows it', () => {
  let n = 0;
  const cache = createMonitorStatusCache({ ttlMs: 60_000, compute: () => ({ n: ++n, text: 'статус' }) });
  assert.equal(cache.fresh(), false);
  const a = cache.get();
  assert.equal(a.json, JSON.stringify(a.body));
  assert.equal(cache.fresh(), true);
  assert.equal(cache.get().json, a.json);
  const b = cache.get({ force: true });
  assert.notEqual(b.etag, a.etag); assert.equal(b.json, '{"n":2,"text":"статус"}');
  cache.invalidate(); assert.equal(cache.fresh(), false);
});
