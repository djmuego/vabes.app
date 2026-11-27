import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createAccountAuth } from './account-auth.mjs';
import { createAccountApi } from './account-api.mjs';
import { createAccountNodeHandler } from './account-node-handler.mjs';

test('standalone account page and authenticated API work through the Node HTTP adapter', async () => {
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
    account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: true });
    handle = createAccountNodeHandler({ auth: account.auth,
      accountApi: createAccountApi({ auth: account.auth, profiles: account.profiles, baseURL, localPassword: true }), baseURL, localPassword: true });

    const page = await fetch(baseURL + '/account/');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /id="signedOut"/);
    assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
    for (const file of ['account.js', 'account.css']) {
      const asset = await fetch(baseURL + '/account/' + file);
      assert.equal(asset.status, 200);
      assert.ok((await asset.text()).length > 100);
    }
    const signup = await fetch(baseURL + '/api/auth/sign-up/email', {
      method: 'POST', headers: { origin: baseURL, 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Test Owner', email: 'owner@example.test', password: 'a-long-test-password-42' }),
    });
    assert.equal(signup.status, 200, await signup.text());
    const cookie = signup.headers.get('set-cookie')?.split(';')[0];
    assert.match(cookie, /session_token/);
    const me = await fetch(baseURL + '/api/account/me', { headers: { cookie } });
    assert.equal((await me.json()).user.email, 'owner@example.test');
    const patch = await fetch(baseURL + '/api/account/profile', {
      method: 'PATCH', headers: { cookie, origin: baseURL, 'content-type': 'application/json' },
      body: JSON.stringify({ displayName: 'Alex', audience: '20plus' }),
    });
    assert.equal(patch.status, 200);
    assert.equal((await patch.json()).audience.band, '20plus');
    const signout = await fetch(baseURL + '/api/auth/sign-out', {
      method: 'POST', headers: { cookie, origin: baseURL, 'content-type': 'application/json' }, body: '{}',
    });
    assert.equal(signout.status, 200);
    const signedOut = await fetch(baseURL + '/api/account/me', { headers: { cookie } });
    assert.equal((await signedOut.json()).authenticated, false);
  } finally {
    account?.close();
    server.close();
  }
});
