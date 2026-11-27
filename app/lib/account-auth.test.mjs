import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createAccountAuth } from './account-auth.mjs';
import { projectFarmAudience } from './account-profile.mjs';
import { createAccountApi } from './account-api.mjs';
import { createWebmoonLicenseBridge } from './webmoon-license-bridge.mjs';

const baseURL = 'http://127.0.0.1:7090';
const credentials = { name: 'Test Owner', email: 'owner@example.test', password: 'a-long-test-password-42' };

async function post(auth, path, body, cookie = '') {
  return auth.handler(new Request(baseURL + '/api/auth/' + path, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: baseURL, ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  }));
}

test('Better Auth signs up, signs in, persists a server session, and signs out', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: true });
  try {
    const signup = await post(account.auth, 'sign-up/email', credentials);
    assert.equal(signup.status, 200, await signup.text());
    const cookie = signup.headers.get('set-cookie')?.split(';')[0];
    assert.match(cookie, /session_token/);
    const session = await account.auth.api.getSession({ headers: new Headers({ cookie }) });
    assert.equal(session.user.email, credentials.email);
    const wrong = await post(account.auth, 'sign-in/email', { email: credentials.email, password: 'wrong-password-123' });
    assert.notEqual(wrong.status, 200);
    const signout = await post(account.auth, 'sign-out', {}, cookie);
    assert.equal(signout.status, 200);
    assert.equal(await account.auth.api.getSession({ headers: new Headers({ cookie }) }), null);
    const signin = await post(account.auth, 'sign-in/email', { email: credentials.email, password: credentials.password });
    assert.equal(signin.status, 200);
  } finally { account.close(); }
});

test('configured mail delivery gates sign-in on verification and exposes recovery mail', async () => {
  const sent = [];
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: true,
    sendMail: async message => { sent.push(message); } });
  try {
    const signup = await post(account.auth, 'sign-up/email', credentials);
    assert.equal(signup.status, 200, await signup.text());
    assert.equal(account.mailReady, true);
    assert.equal(signup.headers.get('set-cookie'), null);
    assert.equal(sent[0]?.kind, 'email-verification');
    assert.equal(sent[0]?.to, credentials.email);
    const reset = await post(account.auth, 'request-password-reset', { email: credentials.email, redirectTo: baseURL + '/account/' });
    assert.equal(reset.status, 200, await reset.text());
    assert.equal(sent.at(-1)?.kind, 'password-reset');
    assert.equal(sent.at(-1)?.to, credentials.email);
  } finally { account.close(); }
});

test('profile is scoped by account and cannot grant age or operational rights by legacy defaults', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: true });
  try {
    const saved = account.profiles.patch('user_1', {
      displayName: 'Alex', locale: 'ru', timezone: 'Asia/Bangkok', experience: 'expert',
      programmingLanguages: ['TypeScript', 'Python'], stack: ['Node.js'],
      explanationDepth: 'concise', interactionStyle: 'playful', autonomy: 'routine',
      voiceEnabled: true, voiceVolume: 35, notificationsEnabled: false,
    });
    assert.equal(saved.displayName, 'Alex');
    assert.deepEqual(saved.programmingLanguages, ['TypeScript', 'Python']);
    assert.equal(account.profiles.get('user_2').displayName, '');
    assert.deepEqual(projectFarmAudience(saved, { authenticated: true }), { band: 'unknown', source: 'none', ageVerified: false, ageYears: null, birthYear: null });
    assert.deepEqual(projectFarmAudience({ audience: '20plus' }), { band: 'unknown', source: 'none', ageVerified: false, ageYears: null, birthYear: null });
    assert.deepEqual(projectFarmAudience({ audience: '20plus' }, { authenticated: true }), { band: '20plus', source: 'account-self-declared', ageVerified: false, ageYears: null, birthYear: null });
    const withBirth = account.profiles.patch('user_1', { birthYear: 2010 });
    assert.equal(withBirth.birthYear, 2010);
    assert.deepEqual(projectFarmAudience(withBirth, { authenticated: true, now: new Date('2026-06-01T00:00:00Z') }), {
      band: 'under20', source: 'account-birth-year', ageVerified: false, ageYears: 16, birthYear: 2010,
    });
    assert.throws(() => account.profiles.patch('user_1', { canDeploy: true }), /unsupported field/);
  } finally { account.close(); }
});

test('avatar rejects spoofed types and oversized files', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: true });
  try {
    assert.throws(() => account.profiles.setAvatar('user_1', Buffer.from('<svg>'), 'image/png'), /avatar type/);
    assert.throws(() => account.profiles.setAvatar('user_1', Buffer.alloc(2 * 1024 * 1024 + 1), 'image/png'), /avatar size/);
    const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), Buffer.alloc(20)]);
    account.profiles.setAvatar('user_1', png, 'image/png');
    assert.equal(account.profiles.get('user_1').hasAvatar, true);
    assert.equal(account.profiles.getAvatar('user_1').mime, 'image/png');
  } finally { account.close(); }
});

test('account API requires a session and a same-origin mutation; it never confirms an unconfigured license', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: true });
  try {
    const handle = createAccountApi({ auth: account.auth, profiles: account.profiles, baseURL });
    const local = await handle(new Request(baseURL + '/api/account/me'));
    assert.equal((await local.json()).mode, 'local');
    const signup = await post(account.auth, 'sign-up/email', credentials);
    const cookie = signup.headers.get('set-cookie').split(';')[0];
    const me = await handle(new Request(baseURL + '/api/account/me', { headers: { cookie } }));
    assert.equal((await me.json()).user.email, credentials.email);
    const blocked = await handle(new Request(baseURL + '/api/account/profile', {
      method: 'PATCH', headers: { cookie, 'content-type': 'application/json', origin: 'https://other.example' },
      body: JSON.stringify({ displayName: 'Wrong' }),
    }));
    assert.equal(blocked.status, 403);
    const patch = await handle(new Request(baseURL + '/api/account/profile', {
      method: 'PATCH', headers: { cookie, 'content-type': 'application/json', origin: baseURL },
      body: JSON.stringify({ displayName: 'Alex', audience: 'under20' }),
    }));
    assert.equal((await patch.json()).audience.band, 'under20');
    const license = await handle(new Request(baseURL + '/api/account/license', {
      method: 'POST', headers: { cookie, 'content-type': 'application/json', origin: baseURL },
      body: JSON.stringify({ key: 'SYNTHETIC-TEST-KEY' }),
    }));
    assert.equal(license.status, 503);
    assert.equal((await license.json()).license.state, 'unknown');
    const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), Buffer.alloc(20)]);
    const form = new FormData();
    form.set('avatar', new File([png], 'profile.png', { type: 'image/png' }));
    const upload = await handle(new Request(baseURL + '/api/account/avatar', { method: 'POST', headers: { cookie, origin: baseURL }, body: form }));
    assert.equal(upload.status, 200);
    const avatar = await handle(new Request(baseURL + '/api/account/avatar', { headers: { cookie } }));
    assert.equal(avatar.headers.get('content-type'), 'image/png');
    assert.equal(avatar.headers.get('cache-control'), 'no-store');
  } finally { account.close(); }
});

test('me JSON shape includes license projection and password feature flags', async () => {
  const account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(32).toString('base64url'), baseURL, localPassword: false });
  try {
    const license = {
      configured: true,
      localEntitlement: () => ({
        state: 'trial', mode: 'full', edition: 'Pro', reason: null,
        updatesUntil: null, offlineUntil: null, nextRefreshAt: null, devices: { current: { label: 'TestPC' } },
      }),
    };
    const handle = createAccountApi({
      auth: account.auth, profiles: account.profiles, baseURL, localPassword: false, license,
    });
    const me = await (await handle(new Request(baseURL + '/api/account/me'))).json();
    assert.equal(me.mode, 'local');
    assert.equal(me.authenticated, false);
    assert.equal(me.features.localPassword, false);
    assert.equal(me.features.passwordRecovery, false);
    assert.equal(me.licenseConfigured, true);
    assert.equal(me.license.state, 'trial');
    assert.equal(me.license.edition, 'Pro');
    assert.equal(me.license.devices.current.label, 'TestPC');
    assert.doesNotMatch(JSON.stringify(me), /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\./);
  } finally { account.close(); }
});

test('license bridge stays unknown without a confirmed verification adapter', async () => {
  let called = 0;
  const transport = {
    async activate({ accountId, key }) { called++; assert.equal(key, 'SYNTHETIC-TEST-KEY'); return { accountId, state: 'active' }; },
    async status() { return { accountId: 'other', state: 'active' }; },
    async revoke() { return { revoked: true }; },
  };
  const unconfigured = createWebmoonLicenseBridge({ transport });
  assert.equal(unconfigured.configured, false);
  assert.equal((await unconfigured.activate('user_1', 'SYNTHETIC-TEST-KEY')).state, 'unknown');
  assert.equal(called, 0);

  const bridge = createWebmoonLicenseBridge({ transport, verifyEntitlement: async value => value });
  assert.equal((await bridge.activate('user_1', 'SYNTHETIC-TEST-KEY')).state, 'active');
  assert.equal(called, 1);
  assert.equal((await bridge.status('user_1')).reason, 'entitlement-unverified');
  assert.equal((await bridge.revoke('user_1')).reason, 'revoked');
});
