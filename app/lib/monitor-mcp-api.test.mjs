import test from 'node:test';
import assert from 'node:assert/strict';
import { handleMcpApi, MCP_API_PATHS } from './monitor-mcp-api.mjs';
import { loopbackHeadersWithToken, loopbackHeaders } from './loopback-test-headers.mjs';

const PORT = 7090;
const TOKEN = 'secret';

function mockRes() {
  let code = 200;
  let body = '';
  const headers = {};
  return {
    headersSent: false,
    writeHead(c, h) {
      code = c;
      Object.assign(headers, h || {});
      this.headersSent = true;
    },
    end(chunk) {
      if (chunk) body += chunk;
    },
    get status() {
      return code;
    },
    get json() {
      return JSON.parse(body || '{}');
    },
  };
}

test('MCP_API_PATHS', () => {
  assert.ok(MCP_API_PATHS.includes('/api/mcp'));
});

test('handleMcpApi 503 when host missing', async () => {
  const res = mockRes();
  const handled = await handleMcpApi({ url: '/api/mcp', method: 'GET', headers: {} }, res, {
    token: 'tok',
    port: PORT,
    host: null,
  });
  assert.equal(handled, true);
  assert.equal(res.status, 503);
  assert.equal(res.json.error, 'mcp-disabled');
});

test('handleMcpApi GET list with token', async () => {
  const res = mockRes();
  const host = { list: () => ({ enabled: true, servers: [] }), refresh: async () => ({ enabled: true, servers: [] }) };
  await handleMcpApi(
    {
      url: '/api/mcp',
      method: 'GET',
      headers: loopbackHeadersWithToken(TOKEN, PORT),
    },
    res,
    { token: TOKEN, port: PORT, host },
  );
  assert.equal(res.status, 200);
  assert.equal(res.json.ok, true);
  assert.equal(res.json.enabled, true);
});

test('handleMcpApi 403 without token', async () => {
  const res = mockRes();
  await handleMcpApi(
    { url: '/api/mcp', method: 'GET', headers: loopbackHeaders(PORT) },
    res,
    { token: TOKEN, port: PORT, host: { list: () => ({ enabled: false, servers: [] }) } },
  );
  assert.equal(res.status, 403);
});

test('handleMcpApi POST refresh', async () => {
  const res = mockRes();
  let refreshed = false;
  const host = {
    list: () => ({ enabled: true, servers: [] }),
    refresh: async () => {
      refreshed = true;
      return { enabled: true, servers: [{ id: 'a', state: 'running', toolCount: 2 }] };
    },
  };
  await handleMcpApi(
    {
      url: '/api/mcp/refresh',
      method: 'POST',
      headers: loopbackHeadersWithToken(TOKEN, PORT),
    },
    res,
    { token: TOKEN, port: PORT, host },
  );
  assert.equal(refreshed, true);
  assert.equal(res.json.servers[0]?.toolCount, 2);
});

test('handleMcpApi blocks foreign origin', async () => {
  const res = mockRes();
  await handleMcpApi(
    {
      url: '/api/mcp',
      method: 'GET',
      headers: { ...loopbackHeaders(PORT), 'x-loops-token': TOKEN, origin: 'http://evil.test' },
    },
    res,
    { token: TOKEN, port: PORT, host: { list: () => ({ enabled: true, servers: [] }) } },
  );
  assert.equal(res.status, 403);
});

test('handleMcpApi 405 for wrong method', async () => {
  const res = mockRes();
  await handleMcpApi(
    {
      url: '/api/mcp',
      method: 'DELETE',
      headers: loopbackHeadersWithToken(TOKEN, PORT),
    },
    res,
    { token: TOKEN, port: PORT, host: { list: () => ({}) } },
  );
  assert.equal(res.status, 405);
});

test('handleMcpApi GET /api/mcp rejects foreign HTTP Host', async () => {
  const res = mockRes();
  const list = { enabled: true, servers: [] };
  await handleMcpApi(
    {
      url: '/api/mcp',
      method: 'GET',
      headers: { host: `evil.example:${PORT}`, 'x-loops-token': TOKEN, origin: `http://127.0.0.1:${PORT}` },
    },
    res,
    { token: TOKEN, port: PORT, host: { list: () => list } },
  );
  assert.equal(res.status, 403);
});

test('handleMcpApi GET /api/mcp rejects luna://app read-only origin like base', async () => {
  const res = mockRes();
  await handleMcpApi(
    {
      url: '/api/mcp',
      method: 'GET',
      headers: { ...loopbackHeaders(PORT), 'x-loops-token': TOKEN, origin: 'luna://app' },
    },
    res,
    { token: TOKEN, port: PORT, host: { list: () => ({ enabled: true, servers: [] }) } },
  );
  assert.equal(res.status, 403);
});

test('handleMcpApi unknown path returns false', async () => {
  const res = mockRes();
  const handled = await handleMcpApi({ url: '/api/other', method: 'GET', headers: {} }, res, {
    token: 'x',
    port: PORT,
    host: { list: () => ({}) },
  });
  assert.equal(handled, false);
});
