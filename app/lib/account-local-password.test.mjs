import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createAccountAuth } from './account-auth.mjs';
import { createAccountApi } from './account-api.mjs';
import { createAccountNodeHandler, isPasswordAuthPath } from './account-node-handler.mjs';

test('password auth paths are recognized', () => {
  assert.equal(isPasswordAuthPath('/api/auth/sign-in/email'), true);
  assert.equal(isPasswordAuthPath('/api/auth/sign-out'), false);
});

test('with localPassword off, password routes answer 404 and features hide password UI', async () => {
  let handle;
  const server = createServer((req, res) => {
    void handle(req, res).then(found => {
      if (!found) { res.statusCode = 404; res.end(); }
    }).catch(() => { res.statusCode = 500; res.end(); });
  });
  let account;
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const baseURL = `http://127.0.0.1:${server.address().port}`;
    account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: false });
    handle = createAccountNodeHandler({
      auth: account.auth,
      accountApi: createAccountApi({ auth: account.auth, profiles: account.profiles, baseURL, localPassword: false }),
      baseURL,
      localPassword: false,
    });
    for (const path of ['/api/auth/sign-up/email', '/api/auth/sign-in/email', '/api/auth/change-password']) {
      const res = await fetch(baseURL + path, {
        method: 'POST', headers: { origin: baseURL, 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'x@y.test', password: 'a-long-test-password-42', name: 'X' }),
      });
      assert.equal(res.status, 404, path);
    }
    const me = await (await fetch(baseURL + '/api/account/me')).json();
    assert.equal(me.features.localPassword, false);
    assert.equal(me.features.passwordRecovery, false);
    assert.ok(me.profile);
    assert.equal(me.profile.displayName, '');
  } finally {
    account?.close();
    server.close();
  }
});