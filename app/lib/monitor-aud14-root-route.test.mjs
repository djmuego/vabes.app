import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { hostAllowed } from './local-request-auth.mjs';
import { createMonitorHtmlCache } from './monitor-html-cache.mjs';
import { serveHashedAsset, shortFileHash } from './hashed-assets.mjs';
import { CSP_REPORT_ONLY_POLICY, handleMonitorCspReportApi } from './monitor-csp-report-api.mjs';

let boundPort = 7091;
const TOKEN = 'aud14-route-fixture-token';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const here = root;

function loadRootAndAssetHandler() {
  const source = fs.readFileSync(path.join(here, 'monitor.mjs'), 'utf8');
  const cacheStart = source.indexOf('const pageHtmlCache = createMonitorHtmlCache');
  const sendJsonStart = source.indexOf('function sendJson(', cacheStart);
  const serverStart = source.indexOf('const server = http.createServer');
  const serverEnd = source.indexOf("server.on('error'", serverStart);
  const noop = () => false;
  const noopAsync = async () => false;
  let handle;
  const ctx = {
    createMonitorHtmlCache,
    attachMascotThemes: (html) => html,
    audioGallery: { inject: (html) => html, handle: noop },
    hostAllowed,
    serveHashedAsset,
    serveMascotRequest: noop,
    serveDashboardBrowserModule: noop,
    conversationApiEnabled: () => false,
    CONV_API_PATHS: [],
    handleConversationApi: noopAsync,
    handleDiagnosticsApi: noop,
    parseStatusSectionQuery: () => null,
    pickStatusSections: () => ({}),
    handleHubRoute: noop,
    handleChatApi: noopAsync,
    handleMcpApi: noopAsync,
    handleStackLibraryApi: noopAsync,
    handleLibraryCatalogApi: noopAsync,
    handleChatFiles: noopAsync,
    handlePlanningChatState: noopAsync,
    handleMonitorPowerPolicyApi: noopAsync,
    handleMonitorCspReportApi,
    CSP_REPORT_ONLY_POLICY,
    handleMonitorProjectCleanupApi: noopAsync,
    planningPassport: { handle: noopAsync },
    dashboardMessageTts: { handle: noopAsync, close: () => {} },
    localSttApi: { handle: noopAsync, close: () => {} },
    chatTerminal: { handle: noopAsync, asset: () => null },
    chatImageRuntime: { handle: noopAsync, start: () => {} },
    accountRuntime: { handle: noopAsync },
    annotateStatic: { respond: () => false },
    owlBrain: { settings: () => ({}) },
    vabesMcpHost: null,
    statusCache: { get: () => ({ body: { fixture: true }, etag: '"x"' }) },
    statusVersionStream: { subscribe: () => {}, closeAll: () => {} },
    loopLag: () => ({ label: 'fixture' }),
    clientBuildTracker: { clientBuild: 'fixture' },
    projectCleanup: {},
    chatWorkspaceSettings: {},
    powerPolicy: {},
    cfg: { projects: {} },
    CHAT_IMAGE_PATHS: new Set(),
    TOKEN,
    PORT: boundPort,
    here,
    URL,
    fs,
    path,
    http: { createServer(fn) { handle = fn; return {}; } },
    process: { env: {}, pid: 4242, versions: { node: '24.0.0' } },
    os: { homedir: () => '/fixture-home' },
    slog: () => {},
    sendJson: (res, obj, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); },
    owlRoute: noopAsync,
    act: () => [],
    mdToHtml: () => '',
    compactReportMarkdown: () => '',
    compactWeeklyReport: () => ({}),
    dayReport: () => '',
    denyUnlessTokenRoute: () => true,
    cors: () => {},
    sessionTokenRouteAllowed: () => true,
    RESTART_LEDGER: '/fixture/restart.json',
    STARTED: Date.now(),
    status: () => ({ fixture: true }),
  };
  vm.createContext(ctx);
  vm.runInContext(`${source.slice(cacheStart, sendJsonStart)}\n${source.slice(serverStart, serverEnd)}`, ctx);
  return handle;
}

function listen() {
  let handle;
  const server = createServer((req, res) => handle(req, res));
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      boundPort = server.address().port;
      handle = loadRootAndAssetHandler();
      resolve(server);
    });
  });
}

test('monitor serves hashed home art and GET / etag or 304', async () => {
  const server = await listen();
  try {
    const base = `http://127.0.0.1:${boundPort}`;
    const html = fs.readFileSync(path.join(here, 'index.html'), 'utf8');
    const srcs = [...html.matchAll(/<script src="(\/assets\/[^"]+)"><\/script>/g)].map((m) => m[1]);
    for (const src of srcs) {
      const res = await fetch(`${base}${src}`);
      assert.equal(res.status, 200, src);
      assert.equal(res.headers.get('cache-control'), 'public, max-age=31536000, immutable', src);
      const bytes = Buffer.from(await res.arrayBuffer());
      assert.equal(shortFileHash(bytes), src.match(/\.([0-9a-f]{16})\./)[1]);
    }
    const rootRes = await fetch(`${base}/`);
    assert.equal(rootRes.status, 200);
    assert.equal(rootRes.headers.get('cache-control'), 'no-cache');
    const etag = rootRes.headers.get('etag');
    assert.ok(etag);
    const again = await fetch(`${base}/`, { headers: { 'if-none-match': etag } });
    assert.equal(again.status, 304);
    assert.equal(await again.text(), '');
  } finally {
    await new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
});