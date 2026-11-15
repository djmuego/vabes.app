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

test('apply returns plan-expired and already-applied through API', async () => {
  const t0 = Date.parse('2026-11-15T12:00:00+08:00');
  let clock = t0;
  const cleanup = createProjectCleanup({ now: () => clock });
  const job = cleanup.createJob('vabes');
  await cleanup.finishScan(job, { safe: [{ folder: 'a', path: '/wt/a', repository: '/repo', branch: 'cursor/x' }], kept: [] });
  clock = t0 + 11 * 60 * 1000;
  let res = await resCapture();
  let r = req({
    method: 'POST',
    url: '/api/project-cleanup/apply',
    body: JSON.stringify({ jobId: job.id, confirmCount: 1 }),
    headers: { 'x-vabes-owner-action': 'project-cleanup' },
  });
  let handled = await handleMonitorProjectCleanupApi(r, res, { token: TOKEN, port: 7090, cleanup, projects: {}, cycles: [] });
  assert.equal(handled, true);
  assert.equal(res.code, 403);
  assert.match(res.body, /plan-expired/);

  const execFile = async (file, args) => {
    const cmd = args.join(' ');
    if (cmd.includes('status --porcelain')) return { stdout: '' };
    if (cmd.includes('rev-parse HEAD')) return { stdout: 'abc\n' };
    return { stdout: '' };
  };
  const cleanup2 = createProjectCleanup({ now: () => t0, execFile });
  const job2 = cleanup2.createJob('vabes');
  await cleanup2.finishScan(job2, {
    safe: [{ folder: 'b', path: 'D:\\\\wt\\\\b', repository: 'D:\\\\repo', branch: 'cursor/b' }],
    kept: [],
  });
  await cleanup2.applyPlan(job2.id, 1, { ownerHeader: 'project-cleanup' });
  res = await resCapture();
  r = req({
    method: 'POST',
    url: '/api/project-cleanup/apply',
    body: JSON.stringify({ jobId: job2.id, confirmCount: 1 }),
    headers: { 'x-vabes-owner-action': 'project-cleanup' },
  });
  handled = await handleMonitorProjectCleanupApi(r, res, { token: TOKEN, port: 7090, cleanup: cleanup2, projects: {}, cycles: [] });
  assert.equal(handled, true);
  assert.equal(res.code, 400);
  assert.match(res.body, /already-applied/);
});

test('GET job never applies', async () => {
  const cleanup = createProjectCleanup();
  const res = await resCapture();
  const r = req({ method: 'GET', url: '/api/project-cleanup/job?id=missing' });
  const handled = await handleMonitorProjectCleanupApi(r, res, { token: TOKEN, port: 7090, cleanup, projects: {}, cycles: [] });
  assert.equal(handled, true);
  assert.equal(res.code, 404);
});