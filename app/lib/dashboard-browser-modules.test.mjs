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

test('index.html lazy modules are served together with everything they import (STATUS-PERF-1)', () => {
  const pending = ['/settings-diagnostics-runtime.mjs', '/lib/header-disk-sensor.mjs', '/lib/owl-voice-settings-wire.mjs'];
  const seen = new Set();
  while (pending.length) {
    const url = pending.pop(); if (seen.has(url)) continue; seen.add(url);
    const res = response();
    assert.equal(serveDashboardBrowserModule({ url, method: 'GET' }, res, appDir), true, url);
    assert.equal(res.status, 200, url);
    assert.match(res.headers['content-type'], /text\/javascript/, url);
    const src = String(res.body);
    assert.doesNotMatch(src, /from\s+['"]node:|require\(/, url);
    // Static imports only: the diagnostics copy button's click-time import('./lib/monitor-diagnostics.mjs') is out of scope.
    for (const m of src.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) pending.push(new URL(m[1], 'http://x' + url).pathname);
  }
  assert.ok(seen.has('/lib/owl-voice-route.mjs'));
});
