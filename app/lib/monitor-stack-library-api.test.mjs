import test from 'node:test';
import assert from 'node:assert/strict';
import { handleStackLibraryApi } from './monitor-stack-library-api.mjs';
import { loopbackHeadersWithToken, loopbackHeaders } from './loopback-test-headers.mjs';

const PORT = 7090;
const TOKEN = 'local-test-token';
const AUTH = loopbackHeadersWithToken(TOKEN, PORT);
const DEPS = { token: TOKEN, port: PORT, configDir: '.' };

async function request(url, method = 'GET', headers = AUTH) {
  const response = { status: 0, body: '' };
  const res = {
    writeHead(status) { response.status = status; },
    end(body) { response.body = body; },
  };
  const handled = await handleStackLibraryApi(
    { method, url, headers },
    res,
    DEPS,
  );
  return { handled, ...response };
}

test('the published Vibe methodology is readable by fixed catalog identity', async () => {
  const response = await request('/api/stack-library/read?id=vabes-business-obsidian-method');
  assert.equal(response.handled, true);
  assert.equal(response.status, 200);
  const body = JSON.parse(response.body);
  assert.equal(body.id, 'vabes-business-obsidian-method');
  assert.equal(body.version, '1.0.0');
  assert.match(body.content, /# Методика Vibe — полный пакет для базы знаний/);
  assert.match(body.content, /Готовность и доказательства/);
});

test('the methodology reader denies missing token and arbitrary document paths', async () => {
  assert.equal((await request('/api/stack-library/read?id=vabes-business-obsidian-method', 'GET', {})).status, 403);
  const unknown = await request('/api/stack-library/read?id=..%2F..%2Fprivate');
  assert.equal(unknown.status, 404);
  assert.equal(JSON.parse(unknown.body).error, 'not-found');
});

test('GET /api/stack-library rejects foreign HTTP Host', async () => {
  const response = await request('/api/stack-library', 'GET', {
    host: `evil.example:${PORT}`,
    origin: `http://127.0.0.1:${PORT}`,
  });
  assert.equal(response.status, 403);
});

test('GET /api/stack-library rejects foreign Origin', async () => {
  const response = await request('/api/stack-library', 'GET', {
    ...loopbackHeaders(PORT),
    origin: 'http://evil.test',
  });
  assert.equal(response.status, 403);
});

test('GET /api/stack-library rejects luna://app read-only origin like base', async () => {
  const response = await request('/api/stack-library', 'GET', {
    ...loopbackHeaders(PORT),
    origin: 'luna://app',
  });
  assert.equal(response.status, 403);
});

test('GET /api/stack-library/read rejects luna://app read-only origin like base', async () => {
  const response = await request('/api/stack-library/read?id=vabes-business-obsidian-method', 'GET', {
    ...loopbackHeaders(PORT),
    'x-loops-token': TOKEN,
    origin: 'luna://app',
  });
  assert.equal(response.status, 403);
});
