import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { handleMonitorPowerPolicyApi } from './monitor-power-policy-api.mjs';
import { loopbackHeaders } from './loopback-test-headers.mjs';

const TOKEN = 'test-only-token';

function fakeController() {
  const calls = [];
  const snapshot = () => ({ source: 'vabes-request', requestedMode: calls.at(-1) || 'normal', confirmedMode: calls.at(-1) || 'normal', helperRunning: false, effectiveOsSleepUnknown: true, lastError: null });
  return { calls, status: snapshot, async requestMode(mode) { calls.push(mode); return { ok: true, ...snapshot() }; } };
}

async function invoke({ method = 'GET', origin = 'http://127.0.0.1:7090', token = TOKEN, body = '', contentType = 'application/json', url = '/api/power-policy', controller = fakeController() } = {}) {
  const req = Readable.from(body ? [Buffer.from(body)] : []);
  req.method = method;
  req.url = url;
  req.headers = { ...loopbackHeaders(7090, { origin, 'x-loops-token': token, 'content-type': contentType }) };
  const res = {
    code: null, headers: {}, body: '',
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    writeHead(code, headers = {}) { this.code = code; Object.assign(this.headers, headers); },
    end(value = '') { this.body = String(value); },
  };
  const handled = await handleMonitorPowerPolicyApi(req, res, { token: TOKEN, controller });
  return { handled, res, controller, data: res.body ? JSON.parse(res.body) : null };
}

test('power route is exact, private, and read-only on GET', async () => {
  const miss = await invoke({ url: '/api/power-policy-extra' });
  assert.equal(miss.handled, false);
  assert.equal(miss.res.code, null);
  for (const input of [{ token: '' }, { origin: 'https://example.com' }, { origin: 'http://evil.example:7090' }]) {
    const denied = await invoke(input);
    assert.equal(denied.res.code, 403);
    assert.equal(denied.controller.calls.length, 0);
  }
  const allowed = await invoke();
  assert.equal(allowed.res.code, 200);
  assert.equal(allowed.data.requestedMode, 'normal');
  assert.equal(allowed.data.effectiveOsSleepUnknown, true);
  assert.equal(allowed.controller.calls.length, 0);
});

test('POST accepts only the four exact modes and calls the controller once', async () => {
  for (const mode of ['normal', 'system-awake', 'system-and-display-awake', 'system-awake-display-off-now']) {
    const result = await invoke({ method: 'POST', body: JSON.stringify({ mode }) });
    assert.equal(result.res.code, 200);
    assert.deepEqual(result.controller.calls, [mode]);
    assert.equal(result.data.confirmedMode, mode);
  }
});

test('invalid, oversized, or unauthenticated POST never changes power mode', async () => {
  for (const input of [
    { body: JSON.stringify({ mode: 'normal; powershell.exe' }) },
    { body: JSON.stringify({ mode: 'normal', extra: true }) },
    { body: 'not-json' },
    { body: JSON.stringify({ mode: 'normal' }), contentType: 'text/plain' },
    { body: 'x'.repeat(1025) },
    { body: JSON.stringify({ mode: 'system-awake' }), token: '' },
  ]) {
    const result = await invoke({ method: 'POST', ...input });
    assert.equal(result.res.code >= 400, true);
    assert.equal(result.controller.calls.length, 0);
  }
});

test('monitor dispatch wires only the dedicated controller and does not mutate cycle controls', () => {
  const monitor = fs.readFileSync(fileURLToPath(new URL('../monitor.mjs', import.meta.url)), 'utf8');
  assert.match(monitor, /const powerPolicy = createWindowsPowerPolicy\(\)/);
  assert.match(monitor, /req\.url\?\.split\('\?'\)\[0\] === '\/api\/power-policy'/);
  assert.match(monitor, /handleMonitorPowerPolicyApi\(req, res, \{ token: TOKEN, controller: powerPolicy, port: PORT \}\)/);
  const closeIndex = monitor.indexOf("server.on('close'");
  assert.ok(closeIndex >= 0);
  const closeHandler = monitor.slice(closeIndex, closeIndex + 600);
  assert.match(closeHandler, /void powerPolicy\.dispose\(\)/);
});
