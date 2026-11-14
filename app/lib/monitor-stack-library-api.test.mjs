import test from 'node:test';
import assert from 'node:assert/strict';
import { handleStackLibraryApi } from './monitor-stack-library-api.mjs';
import { loopbackHeadersWithToken } from './loopback-test-headers.mjs';

const AUTH = loopbackHeadersWithToken('local-test-token');

async function request(url, headers = AUTH) {
  const response = { status: 0, body: '' };
  const res = {
    writeHead(status) { response.status = status; },
    end(body) { response.body = body; },
  };
  const handled = await handleStackLibraryApi(
    { method: 'GET', url, headers },
    res,
    { token: 'local-test-token', configDir: '.' },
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
  assert.equal((await request('/api/stack-library/read?id=vabes-business-obsidian-method', {})).status, 403);
  const unknown = await request('/api/stack-library/read?id=..%2F..%2Fprivate');
  assert.equal(unknown.status, 404);
  assert.equal(JSON.parse(unknown.body).error, 'not-found');
});
