import test from 'node:test';
import assert from 'node:assert/strict';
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
