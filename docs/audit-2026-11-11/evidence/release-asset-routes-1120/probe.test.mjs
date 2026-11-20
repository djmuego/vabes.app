import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { inspectReleaseAssetRoutes, runtimeAssets } from './probe.mjs';

const body = 'test payload';
const sha256 = createHash('sha256').update(body).digest('hex');
const manifest = { assets: runtimeAssets.map(url => ({ url, sha256, bytes: Buffer.byteLength(body) })) };
const mime = url => url.endsWith('.mjs') ? 'text/javascript; charset=utf-8' : 'audio/wav';

test('all fixed runtime routes return acceptable media type and exact bytes', async () => {
  const seen = [];
  const result = await inspectReleaseAssetRoutes(manifest, {
    fetchImpl: async (url, opts) => {
      seen.push(new URL(url).pathname);
      assert.equal(new URL(url).origin, 'http://127.0.0.1:7090');
      assert.equal(opts.redirect, 'error');
      return new Response(body, { headers: { 'content-type': mime(url) } });
    },
  });
  assert.deepEqual(seen, runtimeAssets);
  assert.equal(result.state, 'ready');
});

test('404, HTML fallback, wrong bytes, unavailability and invalid pin are distinct blockers', async () => {
  const result = await inspectReleaseAssetRoutes({ assets: manifest.assets.slice(0, -1) }, {
    fetchImpl: async url => {
      const index = runtimeAssets.indexOf(new URL(url).pathname);
      if (index === 0) return new Response('', { status: 404 });
      if (index === 1) return new Response(body, { headers: { 'content-type': 'text/html' } });
      if (index === 2) return new Response('different!', { headers: { 'content-type': mime(url) } });
      throw new Error('connection refused');
    },
  });
  assert.equal(result.state, 'blocked');
  assert.deepEqual(result.results.map(row => row.state),
    ['http-error', 'mime-mismatch', 'bytes-mismatch', 'request-unavailable', 'invalid-manifest']);
});

test('duplicate manifest paths fail closed; unlisted absolute URLs are never read', async () => {
  const seen = [];
  const result = await inspectReleaseAssetRoutes({
    assets: [...manifest.assets, manifest.assets[0], { url: 'https://example.com/anything', sha256, bytes: 12 }],
  }, {
    fetchImpl: async url => {
      seen.push(new URL(url).pathname);
      return new Response(body, { headers: { 'content-type': mime(url) } });
    },
  });
  assert.equal(result.results[0].state, 'invalid-manifest');
  assert.deepEqual(seen, runtimeAssets.slice(1));
});
