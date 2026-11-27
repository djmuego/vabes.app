import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createAccountAuth } from './account-auth.mjs';
import { createAccountApi } from './account-api.mjs';
import { createAccountNodeHandler } from './account-node-handler.mjs';
import { licenseViewForClient } from './account-api.mjs';

test('/api/account/me projection never contains a JWT-shaped token', () => {
  const license = {
    configured: false,
    localEntitlement() {
      return { state: 'unactivated', mode: 'restricted', edition: null, reason: null,
        updatesUntil: null, offlineUntil: null, nextRefreshAt: null };
    },
  };
  const view = licenseViewForClient(license);
  const blob = JSON.stringify(view);
  assert.doesNotMatch(blob, /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\./);
});

test('me handler JSON has no entitlement compact string', async () => {
  let handle;
  const server = createServer((req, res) => {
    void handle(req, res).then(found => { if (!found) { res.statusCode = 404; res.end(); } });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: false });
  handle = createAccountNodeHandler({
    auth: account.auth,
    accountApi: createAccountApi({ auth: account.auth, profiles: account.profiles, baseURL, localPassword: false,
      license: { configured: false, localEntitlement: () => ({ state: 'unknown', mode: 'restricted' }) } }),
    baseURL,
    localPassword: false,
  });
  try {
    const me = await (await fetch(`${baseURL}/api/account/me`)).json();
    const text = JSON.stringify(me);
    assert.doesNotMatch(text, /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\./);
    assert.equal('entitlement' in me, false);
    assert.ok(me.license);
  } finally {
    account.close();
    server.close();
  }
});