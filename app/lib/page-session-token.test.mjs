import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionFetchWrapper } from './page-session-token.mjs';

test('renews once on 403 and retries GET once', async () => {
  let token = 'old';
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, token: init?.headers?.get('x-loops-token') });
    if (url === '/api/session/token') {
      return { ok: true, json: async () => ({ token: 'new' }) };
    }
    if (calls.length === 1) return { status: 403, ok: false };
    return { status: 200, ok: true };
  };
  const wrapped = createSessionFetchWrapper({
    fetchFn,
    getToken: () => token,
    setToken: (t) => { token = t; },
  });
  const res = await wrapped('/api/status', { headers: { 'x-loops-token': 'old' } });
  assert.equal(res.status, 200);
  assert.equal(token, 'new');
  assert.equal(calls.filter((c) => c.url === '/api/status').length, 2);
  assert.equal(calls.filter((c) => c.url === '/api/session/token').length, 1);
});

test('concurrent 403 shares one renewal', async () => {
  let token = 'a';
  let renewCount = 0;
  const fetchFn = async (url) => {
    if (url === '/api/session/token') {
      renewCount += 1;
      await new Promise((r) => setTimeout(r, 30));
      return { ok: true, json: async () => ({ token: 'b' }) };
    }
    return { status: 403, ok: false };
  };
  const wrapped = createSessionFetchWrapper({
    fetchFn,
    getToken: () => token,
    setToken: (t) => { token = t; },
  });
  await Promise.all([
    wrapped('/api/planning-chat-state'),
    wrapped('/api/owl'),
  ]);
  assert.equal(renewCount, 1);
});

test('does not retry POST with body after 403', async () => {
  let retries = 0;
  const fetchFn = async () => {
    retries += 1;
    return { status: 403, ok: false };
  };
  const wrapped = createSessionFetchWrapper({
    fetchFn,
    getToken: () => 't',
    setToken: () => {},
    renewUrl: '/api/session/token',
  });
  const res = await wrapped('/api/control', { method: 'POST', body: '{}' });
  assert.equal(res.status, 403);
  assert.equal(retries, 1);
});

test('stops when renewed token is still refused', async () => {
  const fetchFn = async (url) => {
    if (url === '/api/session/token') {
      return { ok: true, json: async () => ({ token: 'next' }) };
    }
    return { status: 403, ok: false };
  };
  const wrapped = createSessionFetchWrapper({
    fetchFn,
    getToken: () => 'x',
    setToken: () => {},
  });
  const res = await wrapped('/api/status');
  assert.equal(res.status, 403);
});