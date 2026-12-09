import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostAllowed, authorizeLocalRequest, applyReadOnlyCors } from './local-request-auth.mjs';
import { sessionTokenRouteAllowed } from './monitor-session-token-route.mjs';
import { conversationApiEnabled, CONV_API_PATHS } from './monitor-conversation-api.mjs';
import { handleDiagnosticsApi } from './monitor-diagnostics-api.mjs';

const PORT = 7090;
const TOKEN = 'host-gate-fixture-token';

function loadMonitorRequestHandler(over = {}) {
  const source = fs.readFileSync(new URL('../monitor.mjs', import.meta.url), 'utf8');
  const sendJsonStart = source.indexOf('function sendJson(');
  const owlStart = source.indexOf('// ---------- сова');
  const serverStart = source.indexOf('const server = http.createServer');
  const serverEnd = source.indexOf("server.on('error'", serverStart);
  let handle;
  const noop = () => false;
  const noopAsync = async () => false;
  const ctx = {
    hostAllowed,
    authorizeLocalRequest,
    applyReadOnlyCors,
    sessionTokenRouteAllowed,
    conversationApiEnabled,
    CONV_API_PATHS,
    handleConversationApi: noopAsync,
    handleDiagnosticsApi,
    owlBrain: { settings: () => ({}) },
    vabesMcpHost: null,
    statusCache: { fresh: () => true, get: () => ({ body: { fixture: true, port: PORT }, json: JSON.stringify({ fixture: true, port: PORT }), etag: '"fixture-etag"' }) },
    statusPrefetch: async () => {},
    statusForRequest: () => ctx.statusCache.get(),
    loopLag: () => ({ label: 'fixture' }),
    RESTART_LEDGER: '/fixture/restart-ledger.json',
    handleMonitorProjectCleanupApi: noopAsync,
    projectCleanup: {},
    annotateStatic: { respond: () => false },
    chatTerminalAsset: () => null,
    chatWorkspaceSettings: {},
    os: { homedir: () => '/fixture-home' },
    process: { env: {}, pid: 4242, versions: { node: '24.0.0' } },
    http: {
      createServer(fn) {
        handle = fn;
        return {};
      },
    },
    TOKEN,
    PORT,
    URL,
    CHAT_IMAGE_PATHS: new Set(),
    cfg: { projects: {} },
    here: '',
    html: () => '<!doctype html><html><body>fixture-root</body></html>',
    status: () => ({ fixture: true, port: PORT }),
    STARTED: 1_700_000_000_000,
    clientBuildTracker: { clientBuild: 'fixture-build' },
    chatImageRuntime: { handle: noopAsync, start: () => {} },
    accountRuntime: async () => ({ handle: noopAsync }),
    handleChatFiles: noopAsync,
    chatTerminal: { handle: noopAsync, asset: () => null },
    localSttApi: { handle: noopAsync, close: () => {} },
    handlePlanningChatState: noopAsync,
    planningPassport: { handle: noopAsync },
    handleMonitorPowerPolicyApi: noopAsync,
    powerPolicy: {},
    serveMascotRequest: noop,
    audioGallery: { handle: noop },
    serveDashboardBrowserModule: noop,
    handleHubRoute: noop,
    handleChatApi: noopAsync,
    handleMcpApi: noopAsync,
    handleStackLibraryApi: noopAsync,
    handleLibraryCatalogApi: noopAsync,
    slog: () => {},
    fs,
    path: { join: (...p) => p.join('/'), basename: (p) => p, existsSync: () => false },
    ...over,
  };
  vm.createContext(ctx);
  vm.runInContext(`${source.slice(sendJsonStart, owlStart)}\n${source.slice(serverStart, serverEnd)}`, ctx);
  return handle;
}

function call(handle, url, headers = {}, method = 'GET') {
  return new Promise((resolve) => {
    let code = 0;
    let body = '';
    handle(
      { method, url, headers },
      {
        writeHead(c) {
          code = c;
        },
        setHeader() {},
        end(chunk) {
          if (chunk) body += chunk;
          resolve({ code, body });
        },
      },
    );
  });
}

test('GET / rejects evil.example Host before HTML body', async () => {
  const handle = loadMonitorRequestHandler();
  const out = await call(handle, '/', { host: `evil.example:${PORT}` });
  assert.equal(out.code, 403);
  assert.equal(out.body, 'forbidden');
  assert.doesNotMatch(out.body, /fixture-root/);
});

test('GET / rejects missing Host and wrong port before HTML body', async () => {
  const handle = loadMonitorRequestHandler();
  assert.equal((await call(handle, '/', {})).code, 403);
  assert.equal((await call(handle, '/', { host: `127.0.0.1:${PORT + 1}` })).code, 403);
});

test('GET / allows loopback Host values before HTML body', async () => {
  const handle = loadMonitorRequestHandler();
  for (const host of [`127.0.0.1:${PORT}`, `localhost:${PORT}`, `[::1]:${PORT}`]) {
    const out = await call(handle, '/', { host });
    assert.equal(out.code, 200, host);
    assert.match(out.body, /fixture-root/);
  }
});

test('GET /api/status rejects evil.example Host before JSON', async () => {
  const handle = loadMonitorRequestHandler();
  const out = await call(handle, '/api/status', { host: `evil.example:${PORT}` });
  assert.equal(out.code, 403);
  assert.equal(out.body, 'forbidden');
});

test('GET /api/status rejects missing Host and wrong port before JSON', async () => {
  const handle = loadMonitorRequestHandler();
  assert.equal((await call(handle, '/api/status', {})).code, 403);
  assert.equal((await call(handle, '/api/status', { host: `localhost:${PORT + 9}` })).code, 403);
});

test('GET /api/status allows loopback Host values before JSON', async () => {
  const handle = loadMonitorRequestHandler();
  for (const host of [`127.0.0.1:${PORT}`, `localhost:${PORT}`, `[::1]:${PORT}`]) {
    const out = await call(handle, '/api/status', { host });
    assert.equal(out.code, 200, host);
    assert.match(out.body, /"fixture":true/);
  }
});

test('GET /api/session/token rejects evil.example Host before token JSON', async () => {
  const handle = loadMonitorRequestHandler();
  const out = await call(handle, '/api/session/token', { host: `evil.example:${PORT}` });
  assert.equal(out.code, 403);
  assert.equal(out.body, 'forbidden');
});

test('GET /api/session/token rejects missing Host and wrong port before token JSON', async () => {
  const handle = loadMonitorRequestHandler();
  assert.equal((await call(handle, '/api/session/token', {})).code, 403);
  assert.equal((await call(handle, '/api/session/token', { host: `127.0.0.1:${PORT + 2}` })).code, 403);
});

test('GET /api/session/token allows loopback Host values before token JSON', async () => {
  const handle = loadMonitorRequestHandler();
  for (const host of [`127.0.0.1:${PORT}`, `localhost:${PORT}`, `[::1]:${PORT}`]) {
    const out = await call(handle, '/api/session/token', {
      host,
      origin: host.startsWith('[') ? `http://[::1]:${PORT}` : `http://${host}`,
      'sec-fetch-site': 'same-origin',
    });
    assert.equal(out.code, 200, host);
    const json = JSON.parse(out.body);
    assert.equal(json.token, TOKEN);
    assert.equal(json.clientBuild, 'fixture-build');
  }
});
test('GET /api/status rebuild runs after the stat prefetch; a failing build answers 500 (STATUS-PERF-1)', async () => {
  const order = [];
  const handle = loadMonitorRequestHandler({
    statusCache: { fresh: () => false, get: () => { order.push('build'); return { json: '{"ok":1}', etag: '"e1"' }; } },
    statusPrefetch: async () => { order.push('prefetch'); },
  });
  const out = await call(handle, '/api/status', { host: `127.0.0.1:${PORT}` });
  assert.equal(out.code, 200); assert.equal(out.body, '{"ok":1}'); assert.deepEqual(order, ['prefetch', 'build']);
  const bad = loadMonitorRequestHandler({ statusCache: { fresh: () => false, get: () => { throw new Error('boom'); } } });
  assert.equal((await call(bad, '/api/status', { host: `127.0.0.1:${PORT}` })).code, 500);
});
test('account routes wait for the lazily created account runtime; a failed load answers 503 (AUTOSTART-1)', async () => {
  const handle = loadMonitorRequestHandler({ accountRuntime: async () => ({ handle: async (req, res) => { res.writeHead(200); res.end('acct'); return true; } }) });
  const out = await call(handle, '/api/account/session', { host: `127.0.0.1:${PORT}` });
  assert.equal(out.code, 200); assert.equal(out.body, 'acct');
  const bad = loadMonitorRequestHandler({ accountRuntime: () => Promise.reject(new Error('module load failed')) });
  const fail = await call(bad, '/api/auth/session', { host: `127.0.0.1:${PORT}` });
  assert.equal(fail.code, 503); assert.match(fail.body, /account-unavailable/);
});
