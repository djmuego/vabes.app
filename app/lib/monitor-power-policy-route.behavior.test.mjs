import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const monitorPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'monitor.mjs');

function readMonitor() {
  return fs.readFileSync(monitorPath, 'utf8');
}

function powerPolicyDispatchBlock(source, loosePath) {
  const start = source.indexOf("if (req.url?.split('?')[0] === '/api/power-policy')");
  const end = source.indexOf("if (pathname?.startsWith('/api/project-cleanup/'))", start);
  let block = source.slice(start, end).trim();
  if (loosePath) {
    block = block.replace("=== '/api/power-policy'", ".startsWith('/api/power-policy')");
  }
  return block;
}

function closeHandlerBody(source) {
  const open = source.indexOf("server.on('close', () => {");
  const listen = source.indexOf('server.listen', open);
  return source.slice(open + "server.on('close', () => {".length, source.lastIndexOf('});', listen)).trim();
}

function installDispatch({ reject = false, loosePath = false } = {}) {
  const source = readMonitor();
  const handlerCalls = [];
  const sent = [];
  const ctx = {
    __TOKEN: 'route-token',
    __PORT: 7090,
    __powerPolicy: { tag: 'policy' },
    async __handleMonitorPowerPolicyApi(req, res, opts) {
      handlerCalls.push(opts);
      if (reject) throw new Error('handler-reject');
    },
    __sendJson(res, obj, code) {
      sent.push({ obj, code });
    },
    __slog() {},
    handlerCalls,
    sent,
  };
  const script = `function tryPowerPolicyRoute(req, res) {
  const TOKEN = __TOKEN;
  const PORT = __PORT;
  const powerPolicy = __powerPolicy;
  const handleMonitorPowerPolicyApi = __handleMonitorPowerPolicyApi;
  const sendJson = __sendJson;
  const slog = __slog;
  ${powerPolicyDispatchBlock(source, loosePath)}
  return false;
}
this.tryPowerPolicyRoute = tryPowerPolicyRoute;`;
  vm.createContext(ctx);
  vm.runInContext(script, ctx, { filename: 'monitor-power-policy-dispatch-slice.mjs' });
  return ctx;
}

function installClose() {
  const disposeCalls = [];
  const ctx = {
    __dashboardMessageTts: { close() {} },
    __accountRuntime: { close() {} },
    __vabesMcpHost: { stopAll() {} },
    __chatTerminal: { dispose() {} },
    __powerPolicy: { dispose() { disposeCalls.push(1); } },
    __statusVersionStream: { closeAll() {} },
    disposeCalls,
    statusStreamRefresh: null,
  };
  const script = `function runServerClose() {
  const dashboardMessageTts = __dashboardMessageTts;
  const accountRuntime = __accountRuntime;
  let mcpHealthStopped;
  let mcpHealthTimer;
  const vabesMcpHost = __vabesMcpHost;
  const chatTerminal = __chatTerminal;
  const powerPolicy = __powerPolicy;
  const statusVersionStream = __statusVersionStream;
  const setStatusStreamRefresh = (v) => { statusStreamRefresh = v; };
  const clearTimeout = () => {};
  ${closeHandlerBody(readMonitor())}
}
this.runServerClose = runServerClose;`;
  vm.createContext(ctx);
  vm.runInContext(script, ctx, { filename: 'monitor-close-slice.mjs' });
  return ctx;
}

async function route(ctx, url, headersSent = false) {
  const req = { url, method: 'GET' };
  const res = { headersSent };
  ctx.tryPowerPolicyRoute(req, res);
  await new Promise((r) => setImmediate(r));
  return ctx.handlerCalls;
}

test('dispatch reaches power-policy handler for exact path and query variant', async () => {
  const ctx = installDispatch();
  for (const url of ['/api/power-policy', '/api/power-policy?x=1']) {
    const calls = await route(ctx, url);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].token, 'route-token');
    assert.equal(calls[0].port, 7090);
    assert.equal(calls[0].controller.tag, 'policy');
    ctx.handlerCalls.length = 0;
  }
});

test('dispatch ignores /api/power-policyX suffix path', async () => {
  const ctx = installDispatch();
  const calls = await route(ctx, '/api/power-policyX');
  assert.equal(calls.length, 0);
});

test('dispatch maps handler rejection to single 503 when headers not sent', async () => {
  const ctx = installDispatch({ reject: true });
  await route(ctx, '/api/power-policy');
  assert.equal(ctx.sent.length, 1);
  assert.equal(ctx.sent[0].code, 503);
  assert.equal(ctx.sent[0].obj.error, 'power-policy-unavailable');
});

test('dispatch does not send 503 when headers already sent', async () => {
  const ctx = installDispatch({ reject: true });
  await route(ctx, '/api/power-policy', true);
  assert.equal(ctx.sent.length, 0);
});

test('server close handler disposes power policy once', () => {
  const ctx = installClose();
  ctx.runServerClose();
  assert.equal(ctx.disposeCalls.length, 1);
});

test('breakage probe: startsWith path wiring would hit the X suffix', async () => {
  const ctx = installDispatch({ loosePath: true });
  const calls = await route(ctx, '/api/power-policyX');
  assert.equal(calls.length, 1);
});