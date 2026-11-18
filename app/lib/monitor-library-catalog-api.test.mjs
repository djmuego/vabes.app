import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleLibraryCatalogApi } from './monitor-library-catalog-api.mjs';
import { loopbackHeadersWithToken, loopbackHeaders } from './loopback-test-headers.mjs';

const PORT = 7090;
const TOKEN = 'local-test-token';
const AUTH = loopbackHeadersWithToken(TOKEN, PORT);

async function request(url, headers = AUTH) {
  const response = { status: 0, body: '' };
  const res = {
    writeHead(status) { response.status = status; },
    end(body) { response.body = body; },
  };
  const handled = await handleLibraryCatalogApi(
    { method: 'GET', url, headers },
    res,
    { token: TOKEN, port: PORT },
  );
  return { handled, ...response };
}

test('catalog api returns phase 0+1 cards for authorized request', async () => {
  const response = await request('/api/library/catalog?audience=internal&lang=ru');
  assert.equal(response.handled, true);
  assert.equal(response.status, 200);
  const body = JSON.parse(response.body);
  assert.equal(body.ok, true);
  assert.equal(body.phase, '0+1');
  assert.ok(body.cards.length >= 10);
  assert.ok(body.frozen.some((row) => row.id === 'curator'));
  assert.deepEqual(body.tabs.map((t) => t.id), ['professions', 'skills', 'templates', 'methodology', 'stacks']);
});

test('catalog api denies missing token', async () => {
  const response = await request('/api/library/catalog', {});
  assert.equal(response.status, 403);
});

test('GET /api/library/catalog rejects foreign HTTP Host', async () => {
  const response = await request('/api/library/catalog', {
    host: `evil.example:${PORT}`,
    origin: `http://127.0.0.1:${PORT}`,
    'x-loops-token': TOKEN,
  });
  assert.equal(response.status, 403);
});

test('GET /api/library/catalog rejects foreign Origin', async () => {
  const response = await request('/api/library/catalog', {
    ...loopbackHeaders(PORT),
    'x-loops-token': TOKEN,
    origin: 'http://evil.test',
  });
  assert.equal(response.status, 403);
});

test('GET /api/library/catalog rejects luna://app read-only origin like base', async () => {
  const response = await request('/api/library/catalog', {
    ...loopbackHeaders(PORT),
    'x-loops-token': TOKEN,
    origin: 'luna://app',
  });
  assert.equal(response.status, 403);
});
