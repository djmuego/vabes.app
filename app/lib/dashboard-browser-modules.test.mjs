import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveDashboardBrowserModule } from './dashboard-browser-modules.mjs';

const appDir = path.dirname(fileURLToPath(new URL('../monitor.mjs', import.meta.url)));

function response() {
  return {
    status: null,
    headers: null,
    body: null,
    writeHead(code, headers) { this.status = code; this.headers = headers; },
    end(body) { this.body = body; },
  };
}

test('monitor dispatch wires dashboard browser module helper before hub routes', () => {
  const monitor = fs.readFileSync(path.join(appDir, 'monitor.mjs'), 'utf8');
  assert.match(monitor, /import \{ serveDashboardBrowserModule \} from '\.\/lib\/dashboard-browser-modules\.mjs'/);
  assert.match(monitor, /if \(serveDashboardBrowserModule\(req, res, here\)\) return;/);
  const audioIdx = monitor.indexOf('if (audioGallery.handle(req,res)) return;');
  const dashIdx = monitor.indexOf('if (serveDashboardBrowserModule(req, res, here)) return;');
  const hubIdx = monitor.indexOf('if (handleHubRoute(req, res, { appDir: here })) return;');
  assert.ok(audioIdx >= 0 && dashIdx > audioIdx && hubIdx > dashIdx);
});

test('settings browser modules are served as JavaScript', () => {
  for (const url of ['/settings-connections-runtime.mjs', '/lib/planning-compose-options.mjs']) {
    const res = response();
    assert.equal(serveDashboardBrowserModule({ url, method: 'GET' }, res, appDir), true);
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/javascript/);
    assert.ok(res.body.length > 100);
  }
});

test('browser module route rejects writes and unlisted paths', () => {
  const write = response();
  assert.equal(serveDashboardBrowserModule({ url: '/settings-connections-runtime.mjs', method: 'POST' }, write, appDir), true);
  assert.equal(write.status, 405);
  assert.equal(serveDashboardBrowserModule({ url: '/lib/mcp-config.mjs', method: 'GET' }, response(), appDir), false);
});

test('library presentation route serves exact module bytes and retains method restrictions', async () => {
  const { readFile } = await import('node:fs/promises');
  const expected = await readFile(path.join(appDir, 'lib', 'library-presentation.mjs'));
  for (const url of ['/lib/library-presentation.mjs', '/lib/library-presentation.mjs?v=fixture']) {
    const res = response();
    assert.equal(serveDashboardBrowserModule({ url, method: 'GET' }, res, appDir), true);
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /^text\/javascript/);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.deepEqual(res.body, expected);
  }
  for (const method of ['POST', 'HEAD']) {
    const res = response();
    assert.equal(serveDashboardBrowserModule({ url: '/lib/library-presentation.mjs', method }, res, appDir), true);
    assert.equal(res.status, 405);
  }
});

test('nearby and encoded module paths remain unlisted', () => {
  for (const url of ['/lib/library-presentation.test.mjs', '/lib/library-presentation.mjs/extra', '/lib/%6cibrary-presentation.mjs', '/lib/../lib/library-presentation.mjs', '/lib/mcp-config.mjs']) {
    const res = response();
    assert.equal(serveDashboardBrowserModule({ url, method: 'GET' }, res, appDir), false, url);
    assert.equal(res.status, null);
  }
});

test('decorative image paths receive fixture 404 through relevant existing route helpers', async () => {
  const { createServer } = await import('node:http');
  const { readFile } = await import('node:fs/promises');
  const { createAudioGallery } = await import('../audio-gallery-server.mjs');
  const { handleHubRoute } = await import('./hub-route.mjs');
  const audio = createAudioGallery({ appDir, soundDir: path.join(appDir, 'nonexistent-fixture-sounds') });
  const server = createServer((req, res) => {
    if (audio.handle(req, res)) return;
    if (serveDashboardBrowserModule(req, res, appDir)) return;
    if (handleHubRoute(req, res, { appDir })) return;
    res.writeHead(404); res.end();
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try {
    for (const name of ['empty-library.webp', 'cover-guides.webp', 'cover-practice.webp']) {
      const bytes = await readFile(path.join(appDir, 'assets', 'library-ux-1119', name));
      assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
      assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
      const res = await fetch(`http://127.0.0.1:${server.address().port}/assets/library-ux-1119/${name}`);
      assert.equal(res.status, 404, name);
    }
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});