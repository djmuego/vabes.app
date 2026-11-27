import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { contentTypeForExt, serveHashedAsset, shortFileHash } from './hashed-assets.mjs';

function response() {
  return { status: null, headers: null, ended: false, writeHead(status, headers) { this.status = status; this.headers = headers; }, end() { this.ended = true; }, destroy() {} };
}

test('short hash and content types', () => {
  const bytes = Buffer.from('fixture');
  assert.equal(shortFileHash(bytes).length, 16);
  assert.equal(contentTypeForExt('svg'), 'image/svg+xml');
});

test('hash mismatch, traversal and wrong method are refused', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'vabes-hash-asset-'));
  try {
    const rel = 'demo/sample.svg';
    const bytes = '<svg xmlns="http://www.w3.org/2000/svg"/>';
    await mkdir(path.dirname(path.join(dir, 'assets', rel)), { recursive: true });
    await writeFile(path.join(dir, 'assets', rel), bytes, 'utf8');
    const hash = shortFileHash(Buffer.from(bytes));
    const manifest = { entries: { [`sample.${hash}.svg`]: { path: rel, type: 'image/svg+xml' } } };
    await writeFile(path.join(dir, 'assets', 'manifest.json'), JSON.stringify(manifest), 'utf8');
    const wrongHash = response();
    assert.equal(serveHashedAsset({ url: '/assets/sample.deadbeefdeadbeef.svg', method: 'GET' }, wrongHash, dir, manifest), true);
    assert.equal(wrongHash.status, 404);
    const staleBytes = response();
    await writeFile(path.join(dir, 'assets', rel), bytes + '-stale', 'utf8');
    assert.equal(serveHashedAsset({ url: `/assets/sample.${hash}.svg`, method: 'GET' }, staleBytes, dir, manifest), true);
    assert.equal(staleBytes.status, 404);
    const traverse = response();
    assert.equal(serveHashedAsset({ url: '/assets/../sample.svg', method: 'GET' }, traverse, dir, manifest), true);
    assert.equal(traverse.status, 400);
    const method = response();
    assert.equal(serveHashedAsset({ url: `/assets/sample.${hash}.svg`, method: 'POST' }, method, dir, manifest), true);
    assert.equal(method.status, 405);
    const other = response();
    assert.equal(serveHashedAsset({ url: '/fonts/x.woff2', method: 'GET' }, other, dir, manifest), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('loopback GET streams bytes with immutable cache headers', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'vabes-hash-http-'));
  try {
    const rel = 'probe/panel.js';
    const bytes = 'globalThis.VabesProbe = 1;';
    await mkdir(path.dirname(path.join(dir, 'assets', rel)), { recursive: true });
    await writeFile(path.join(dir, 'assets', rel), bytes, 'utf8');
    const hash = shortFileHash(Buffer.from(bytes));
    const manifest = { entries: { [`panel.${hash}.js`]: { path: rel, type: 'text/javascript; charset=utf-8' } } };
    await writeFile(path.join(dir, 'assets', 'manifest.json'), JSON.stringify(manifest), 'utf8');
    const server = createServer((req, res) => { if (!serveHashedAsset(req, res, dir, manifest)) { res.writeHead(404); res.end(); } });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    try {
      const res = await fetch(`http://127.0.0.1:${server.address().port}/assets/panel.${hash}.js`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'text/javascript; charset=utf-8');
      assert.equal(res.headers.get('cache-control'), 'public, max-age=31536000, immutable');
      assert.equal(await res.text(), bytes);
    } finally {
      await new Promise((resolve, reject) => server.close(e => (e ? reject(e) : resolve())));
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});