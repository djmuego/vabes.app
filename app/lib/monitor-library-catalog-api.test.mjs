import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleLibraryCatalogApi } from './monitor-library-catalog-api.mjs';
import { loopbackHeadersWithToken } from './loopback-test-headers.mjs';

const AUTH = loopbackHeadersWithToken('local-test-token');

async function request(url, headers = AUTH) {
  const response = { status: 0, body: '' };
  const res = {
    writeHead(status) { response.status = status; },
    end(body) { response.body = body; },
  };
  const handled = await handleLibraryCatalogApi(
    { method: 'GET', url, headers },
    res,
    { token: 'local-test-token' },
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
