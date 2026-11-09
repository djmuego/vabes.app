import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { matchHubPath, matchLegacyHubPath, hubFile, handleHubRoute, hubMissingBody } from './hub-route.mjs';

test('matchHubPath accepts canonical /galaxy entry paths only', () => {
  assert.equal(matchHubPath('/galaxy'), true);
  assert.equal(matchHubPath('/galaxy/'), true);
  assert.equal(matchHubPath('/galaxy/index.html'), true);
  assert.equal(matchHubPath('/hub/'), false);
  assert.equal(matchHubPath('/'), false);
  assert.equal(matchHubPath('/galaxy/x.js'), false);
  assert.equal(matchHubPath('/galaxy/../'), false);
  assert.equal(matchHubPath('/galaxy%2f'), false);
});

test('legacy /hub paths are not served', () => {
  assert.equal(matchLegacyHubPath('/hub/'), true);
  assert.equal(matchHubPath('/hub/'), false);
});

test('hubFile is a fixed relative path under repo root', () => {
  assert.equal(hubFile('D:\\project\\vabes.app'), path.join('D:\\project\\vabes.app', 'hub', 'index.html'));
});

function mockRes() {
  const out = {};
  return {
    out,
    writeHead(status, headers) {
      out.status = status;
      out.headers = headers;
    },
    end(body) {
      out.body = body;
    },
  };
}

test('handleHubRoute returns html when hub file exists', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-route-'));
  const hubDir = path.join(tmp, 'hub');
  fs.mkdirSync(hubDir);
  fs.writeFileSync(path.join(hubDir, 'index.html'), '<!doctype html><title>Хаб</title>', 'utf8');
  const appDir = path.join(tmp, 'app');
  fs.mkdirSync(appDir);

  const req = { method: 'GET', url: '/galaxy/' };
  const res = mockRes();
  const handled = handleHubRoute(req, res, {
    appDir,
    repoRoot: tmp,
    exists: (p) => fs.existsSync(p),
    readFile: (p) => fs.readFileSync(p),
  });
  assert.equal(handled, true);
  assert.equal(res.out.status, 200);
  assert.match(String(res.out.body), /Хаб/);
});

test('handleHubRoute 404 when hub missing', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-route-miss-'));
  const appDir = path.join(tmp, 'app');
  fs.mkdirSync(appDir);
  const req = { method: 'GET', url: '/galaxy/' };
  const res = mockRes();
  assert.equal(handleHubRoute(req, res, { appDir, repoRoot: tmp }), true);
  assert.equal(res.out.status, 404);
  assert.equal(res.out.body, hubMissingBody);
});

test('handleHubRoute redirects legacy /hub/', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-route-redir-'));
  const appDir = path.join(tmp, 'app');
  fs.mkdirSync(appDir);
  const req = { method: 'GET', url: '/hub/' };
  const res = mockRes();
  assert.equal(handleHubRoute(req, res, { appDir, repoRoot: tmp }), true);
  assert.equal(res.out.status, 301);
  assert.equal(res.out.headers?.Location, '/galaxy/');
});
