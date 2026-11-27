import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createAccountAuth } from './account-auth.mjs';
import { createAccountApi } from './account-api.mjs';
import { LOCAL_PROFILE_USER_ID } from './account-profile.mjs';

const baseURL = 'http://127.0.0.1:7091';

test('local profile works without a session when localPassword is off', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: false });
  try {
    const handle = createAccountApi({ auth: account.auth, profiles: account.profiles, baseURL, localPassword: false });
    const me0 = await (await handle(new Request(baseURL + '/api/account/me'))).json();
    assert.equal(me0.authenticated, false);
    assert.equal(me0.profile.displayName, '');
  } finally {
    account.close();
  }
});

test('local profile patch and linkWebmoonUid preserve legacy rows', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: false });
  try {
    account.profiles.patch('legacy_user', { displayName: 'Legacy', ageYears: 40 });
    const handle = createAccountApi({ auth: account.auth, profiles: account.profiles, baseURL, localPassword: false });
    const patched = await handle(new Request(baseURL + '/api/account/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', origin: baseURL },
      body: JSON.stringify({ displayName: 'Local user', ageYears: 22 }),
    }));
    assert.equal(patched.status, 200);
    assert.equal((await patched.json()).profile.displayName, 'Local user');
    account.profiles.linkWebmoonUid('wm_uid_42');
    assert.equal(account.profiles.get('legacy_user').displayName, 'Legacy');
    assert.equal(account.profiles.get(LOCAL_PROFILE_USER_ID).displayName, 'Local user');
    assert.equal(account.profiles.get('wm_uid_42').displayName, 'Local user');
    assert.equal(account.profiles.resolveActiveUserId(), 'wm_uid_42');
    const me = await (await handle(new Request(baseURL + '/api/account/me'))).json();
    assert.equal(me.profile.displayName, 'Local user');
  } finally {
    account.close();
  }
});