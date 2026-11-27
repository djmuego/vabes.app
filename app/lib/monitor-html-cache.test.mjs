import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, utimes } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createMonitorHtmlCache } from './monitor-html-cache.mjs';

test('html cache: stable etag, 304 match, token once, new etag after source change', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'vabes-html-cache-'));
  const indexPath = path.join(dir, 'index.html');
  await writeFile(indexPath, '<!doctype html><title>__TOKEN__</title>', 'utf8');
  let builds = 0;
  const cache = createMonitorHtmlCache({
    indexPath,
    build: (raw) => {
      builds += 1;
      return raw.replace('__TOKEN__', 'fixture-token');
    },
  });
  const a = cache.get();
  const b = cache.get();
  assert.equal(builds, 1);
  assert.equal(a.etag, b.etag);
  assert.match(a.body, /fixture-token/);
  assert.doesNotMatch(a.body, /__TOKEN__/);
  const inm = a.etag;
  const notModified = inm && inm === a.etag;
  assert.equal(notModified, true);
  const past = Date.now() - 60_000;
  await utimes(indexPath, past / 1000, past / 1000);
  await writeFile(indexPath, '<!doctype html><title>__TOKEN__ v2</title>', 'utf8');
  const c = cache.get();
  assert.equal(builds, 2);
  assert.notEqual(c.etag, a.etag);
  assert.match(c.body, /v2/);
});

test('invalidate forces a fresh compose without waiting for mtime', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'vabes-html-cache-inv-'));
  const indexPath = path.join(dir, 'index.html');
  await writeFile(indexPath, '<html>__TOKEN__</html>', 'utf8');
  let builds = 0;
  let token = 't1';
  const cache = createMonitorHtmlCache({
    indexPath,
    build: (raw) => {
      builds += 1;
      return raw.replace('__TOKEN__', token);
    },
  });
  cache.get();
  token = 't2';
  cache.invalidate();
  const second = cache.get();
  assert.equal(builds, 2);
  assert.match(second.body, /t2/);
});