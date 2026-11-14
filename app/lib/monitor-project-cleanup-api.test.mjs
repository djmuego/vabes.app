import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { handleMonitorProjectCleanupApi } from './monitor-project-cleanup-api.mjs';
import { createProjectCleanup } from './project-cleanup.mjs';
import { loopbackHeaders, loopbackHeadersWithToken } from './loopback-test-headers.mjs';

const TOKEN = 'test-token';

function req({ method = 'GET', url = '/', body = '', headers = {} } = {}) {
  const r = Readable.from(body ? [Buffer.from(body)] : []);
  r.method = method;
  r.url = url;
  r.headers = { ...loopbackHeadersWithToken(TOKEN), ...headers };
  return r;
}

async function resCapture() {
  const res = {
    code: 0,
    body: '',
    headers: {},
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    writeHead(code, h = {}) { this.code = code; Object.assign(this.headers, h); },
    end(v = '') { this.body = String(v); },
  };
  return res;
}

test('routes: no token is forbidden', async () => {
  const cleanup = createProjectCleanup();
  const res = await resCapture();
  const r = Readable.from([Buffer.from('{}')]);
  r.method = 'POST';
  r.url = '/api/project-cleanup/scan';
  r.headers = { ...loopbackHeaders(7090) };
  const handled = await handleMonitorProjectCleanupApi(r, res, { token: TOKEN, port: 7090, cleanup, projects: {}, cycles: [] });
  assert.equal(handled, true);
  assert.equal(res.code, 403);
});

test('foreign Host is forbidden', async () => {
  const cleanup = createProjectCleanup();
  const res = await resCapture();
  const r = req({
    method: 'POST',
    url: '/api/project-cleanup/scan',
    body: '{"project":"vabes"}',
    headers: loopbackHeadersWithToken(TOKEN, 7090),
  });
  r.headers.host = 'evil.example:7090';
  const handled = await handleMonitorProjectCleanupApi(r, res, {
    token: TOKEN,
    port: 7090,
    cleanup,
    projects: { vabes: { folder: 'D:\\\\project\\\\vabes.app' } },
    cycles: [],
  });
  assert.equal(handled, true);
  assert.equal(res.code, 403);
});

test('GET job never applies', async () => {
  const cleanup = createProjectCleanup();
  const res = await resCapture();
  const r = req({ method: 'GET', url: '/api/project-cleanup/job?id=missing' });
  const handled = await handleMonitorProjectCleanupApi(r, res, { token: TOKEN, port: 7090, cleanup, projects: {}, cycles: [] });
  assert.equal(handled, true);
  assert.equal(res.code, 404);
});