import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createAccountAuth } from './account-auth.mjs';
import { createAccountApi } from './account-api.mjs';
import { validateAgeYearsValue, validateProfilePatch, projectFarmAudience } from './account-profile.mjs';

const baseURL = 'http://127.0.0.1:7090';

test('validateAgeYearsValue accepts clear, bounds and rejects invalid input', () => {
  assert.equal(validateAgeYearsValue(null), null);
  assert.equal(validateAgeYearsValue(''), null);
  assert.equal(validateAgeYearsValue(25), 25);
  assert.throws(() => validateAgeYearsValue(0), /ageYears/);
  assert.throws(() => validateAgeYearsValue(121), /ageYears/);
  assert.throws(() => validateAgeYearsValue(12.5), /ageYears/);
  assert.throws(() => validateAgeYearsValue('abc'), /ageYears/);
});

test('ageYears saves, reloads, edits and clears in profile store', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: true });
  try {
    account.profiles.patch('legacy_user', { displayName: 'Legacy' });
    assert.equal(account.profiles.get('legacy_user').ageYears, null);
    const saved = account.profiles.patch('user_a', { displayName: 'A', ageYears: 34 });
    assert.equal(saved.ageYears, 34);
    assert.equal(account.profiles.get('user_a').ageYears, 34);
    const edited = account.profiles.patch('user_a', { ageYears: 35 });
    assert.equal(edited.ageYears, 35);
    const cleared = account.profiles.patch('user_a', { ageYears: null });
    assert.equal(cleared.ageYears, null);
    assert.equal(account.profiles.get('user_a').ageYears, null);
  } finally {
    account.close();
  }
});

test('validateProfilePatch rejects bad ageYears in save handler path', () => {
  assert.throws(() => validateProfilePatch({ ageYears: 0 }), /ageYears/);
  assert.throws(() => validateProfilePatch({ ageYears: 200 }), /ageYears/);
  assert.deepEqual(validateProfilePatch({ ageYears: null }), { ageYears: null });
});

test('projectFarmAudience prefers stored ageYears over legacy birthYear', () => {
  assert.deepEqual(projectFarmAudience({
    audience: 'unknown', ageYears: 17,
  }, { authenticated: true }), {
    band: 'under20', source: 'account-age-years', ageVerified: false, ageYears: 17, birthYear: null,
  });
});

test('account API patch persists ageYears through authenticated PATCH', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: true });
  try {
    const handle = createAccountApi({ auth: account.auth, profiles: account.profiles, baseURL, localPassword: true });
    const signup = await account.auth.handler(new Request(baseURL + '/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseURL },
      body: JSON.stringify({ name: 'Test', email: 'age@test.local', password: 'LongPassword1!' }),
    }));
    const cookie = signup.headers.get('set-cookie').split(';')[0];
    const patch = await handle(new Request(baseURL + '/api/account/profile', {
      method: 'PATCH',
      headers: { cookie, 'content-type': 'application/json', origin: baseURL },
      body: JSON.stringify({ displayName: 'Test', ageYears: 42 }),
    }));
    assert.equal(patch.status, 200);
    assert.equal((await patch.json()).profile.ageYears, 42);
    const me = await handle(new Request(baseURL + '/api/account/me', { headers: { cookie } }));
    assert.equal((await me.json()).profile.ageYears, 42);
    const clear = await handle(new Request(baseURL + '/api/account/profile', {
      method: 'PATCH',
      headers: { cookie, 'content-type': 'application/json', origin: baseURL },
      body: JSON.stringify({ ageYears: null }),
    }));
    assert.equal((await clear.json()).profile.ageYears, null);
    const bad = await handle(new Request(baseURL + '/api/account/profile', {
      method: 'PATCH',
      headers: { cookie, 'content-type': 'application/json', origin: baseURL },
      body: JSON.stringify({ ageYears: 0 }),
    }));
    assert.equal(bad.status, 400);
  } finally {
    account.close();
  }
});

test('ageYears is visible only to the signed-in profile owner', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: true });
  try {
    const handle = createAccountApi({ auth: account.auth, profiles: account.profiles, baseURL, localPassword: true });
    const mkUser = async (email) => {
      const signup = await account.auth.handler(new Request(baseURL + '/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: baseURL },
        body: JSON.stringify({ name: 'User', email, password: 'OwnerPassword12!' }),
      }));
      return signup.headers.get('set-cookie').split(';')[0];
    };
    const cookieA = await mkUser('owner-a@fixture.local');
    const cookieB = await mkUser('owner-b@fixture.local');
    await handle(new Request(baseURL + '/api/account/profile', {
      method: 'PATCH',
      headers: { cookie: cookieA, 'content-type': 'application/json', origin: baseURL },
      body: JSON.stringify({ ageYears: 28 }),
    }));
    const meA = await (await handle(new Request(baseURL + '/api/account/me', { headers: { cookie: cookieA } }))).json();
    const meB = await (await handle(new Request(baseURL + '/api/account/me', { headers: { cookie: cookieB } }))).json();
    assert.equal(meA.profile.ageYears, 28);
    assert.equal(meB.profile?.ageYears ?? null, null);
    const anon = await handle(new Request(baseURL + '/api/account/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', origin: baseURL },
      body: JSON.stringify({ ageYears: 99 }),
    }));
    assert.equal(anon.status, 401);
    const meAnon = await (await handle(new Request(baseURL + '/api/account/me'))).json();
    assert.equal(meAnon.authenticated, false);
    assert.equal(meAnon.profile, null);
  } finally {
    account.close();
  }
});