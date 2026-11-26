import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const monitorPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'monitor.mjs');

function sliceOwlRouteSource(limitReplace) {
  const source = fs.readFileSync(monitorPath, 'utf8');
  const owlStart = source.indexOf('function owlRoute(req, res) {');
  const owlEnd = source.indexOf('\nfunction terminalLaneActive', owlStart);
  let owl = source.slice(owlStart, owlEnd);
  if (limitReplace) {
    owl = owl.replace('const OWL_BODY_LIMIT = 512 * 1024', `const OWL_BODY_LIMIT = ${limitReplace}`);
  }
  return `var sendJson = __sendJson;\n${owl}\nthis.owlRoute = owlRoute;`;
}

function installOwlRoute(limitReplace) {
  const sent = [];
  let parsed = false;
  let destroyCalls = 0;
  let settleEnd;
  const endDone = new Promise((resolve) => {
    settleEnd = resolve;
  });
  const ctx = {
    denyUnlessTokenRoute: () => true,
    __sendJson(res, obj, code) {
      sent.push({ obj, code });
      settleEnd();
    },
    owlBrain: {
      async handle() {
        parsed = true;
        return { data: { ok: true } };
      },
    },
    monitorInFlightWork: 0,
    restartGate: { tick() {} },
    slog() {},
    maskSecrets: (s) => s,
    Buffer,
    JSON,
  };
  vm.createContext(ctx);
  vm.runInContext(sliceOwlRouteSource(limitReplace), ctx, { filename: 'monitor-owl-body-slice.mjs' });
  return {
    owlRoute: ctx.owlRoute,
    sent,
    get parsed() {
      return parsed;
    },
    wrapDestroy(req) {
      const base = req.destroy?.bind(req) ?? (() => {});
      req.destroy = () => {
        destroyCalls += 1;
        return base();
      };
    },
    get destroyCalls() {
      return destroyCalls;
    },
    endDone,
  };
}

function mockRes() {
  return {
    writeHead() {},
    end() {},
  };
}

function makeReq(chunks) {
  const req = new EventEmitter();
  req.destroy = () => {};
  return {
    req,
    push() {
      for (const c of chunks) req.emit('data', c);
      req.emit('end');
    },
  };
}

async function runRoute(route, req, res, push) {
  route.owlRoute(req, res);
  push();
  await Promise.race([
    route.endDone,
    new Promise((_, reject) => setTimeout(() => reject(new Error('owl route timed out')), 3000)),
  ]);
}

test('owl route body reader rejects 600 KiB with JSON 413 too-large', async () => {
  const route = installOwlRoute();
  const res = mockRes();
  const { req, push } = makeReq([Buffer.alloc(600 * 1024, 0x61)]);
  await runRoute(route, req, res, push);
  assert.equal(route.sent.length, 1);
  assert.equal(route.sent[0].code, 413);
  assert.equal(route.sent[0].obj.error, 'too-large');
  assert.equal(route.sent[0].obj.limitBytes, 524288);
  assert.equal(route.sent[0].obj.gotBytes, 614400);
  assert.equal(route.parsed, false);
});

test('owl route body reader parses 100 KiB JSON under the limit', async () => {
  const route = installOwlRoute();
  const res = mockRes();
  const inner = 'x'.repeat(100 * 1024 - 15);
  const payload = Buffer.from(`{"msg":"${inner}"}`);
  assert.ok(payload.length <= 100 * 1024);
  const { req, push } = makeReq([payload]);
  await runRoute(route, req, res, push);
  assert.equal(route.sent.length, 1);
  assert.equal(route.sent[0].code, 200);
  assert.equal(route.parsed, true);
});

test('owl route body reader destroys the request past 8 MiB hard stop', async () => {
  const route = installOwlRoute();
  const res = mockRes();
  const { req, push } = makeReq([Buffer.alloc(9 * 1024 * 1024, 0x62)]);
  route.wrapDestroy(req);
  await runRoute(route, req, res, push);
  assert.equal(route.destroyCalls, 1);
});

test('breakage probe: 64 KiB limit rejects 100 KiB JSON', async () => {
  const route = installOwlRoute('64 * 1024');
  const res = mockRes();
  const inner = 'y'.repeat(100 * 1024 - 15);
  const payload = Buffer.from(`{"msg":"${inner}"}`);
  const { req, push } = makeReq([payload]);
  await runRoute(route, req, res, push);
  assert.equal(route.parsed, false);
  assert.equal(route.sent[0]?.code, 413);
});