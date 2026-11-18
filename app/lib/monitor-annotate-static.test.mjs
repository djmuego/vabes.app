import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hostAllowed } from './local-request-auth.mjs';
import { createMonitorAnnotateStatic } from './monitor-annotate-static.mjs';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 7090;

test('bundles include annotate-core before tail script', () => {
  const svc = createMonitorAnnotateStatic(appDir);
  const bundle = svc.readForPathname('/annotate-bridge.js');
  assert.match(bundle, /VabesAnnotateCore/);
  assert.match(bundle, /boardOrigin/);
  const browser = svc.readForPathname('/chat-workspace/browser.js');
  assert.ok(browser.indexOf('VabesAnnotateCore') < browser.indexOf('VabesChatsBrowser'));
});

test('GET /annotate-bridge.js serves javascript', () => {
  const svc = createMonitorAnnotateStatic(appDir);
  let status; let headers; let body = '';
  const res = {
    writeHead(code, h) { status = code; headers = h; },
    end(chunk) { body += String(chunk); },
  };
  assert.equal(svc.respond('/annotate-bridge.js', res), true);
  assert.equal(status, 200);
  assert.match(headers['content-type'], /text\/javascript/);
  assert.match(body, /VabesAnnotateCore/);
});

function annotateBridgeStatus(host) {
  const req = { method: 'GET', url: '/annotate-bridge.js', headers: { host } };
  if (!hostAllowed(req, PORT)) return 403;
  const svc = createMonitorAnnotateStatic(appDir);
  let status;
  const res = {
    writeHead(code) { status = code; },
    end() {},
  };
  assert.equal(svc.respond('/annotate-bridge.js', res), true);
  return status;
}

test('GET /annotate-bridge.js allows loopback Host without Origin', () => {
  assert.equal(annotateBridgeStatus(`127.0.0.1:${PORT}`), 200);
});

test('GET /annotate-bridge.js rejects foreign Host before static body', () => {
  assert.equal(annotateBridgeStatus(`evil.example:${PORT}`), 403);
});