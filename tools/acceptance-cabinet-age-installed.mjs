#!/usr/bin/env node
/** Loopback cabinet age acceptance against the running monitor (synthetic user, no BOARD secrets). */
import { randomBytes } from 'node:crypto';

const baseURL = process.env.VABES_ACCEPTANCE_URL || 'http://127.0.0.1:7090';
const origin = baseURL;
const email = `cabinet-age-${randomBytes(6).toString('hex')}@fixture.local`;
const password = `Fx${randomBytes(12).toString('base64url')}!`;

const results = { baseURL, email, steps: [] };

function pass(name, detail = {}) {
  results.steps.push({ name, ok: true, ...detail });
}

function fail(name, detail = {}) {
  results.steps.push({ name, ok: false, ...detail });
  throw new Error(name);
}

async function json(path, options = {}) {
  const response = await fetch(baseURL + path, {
    credentials: 'include',
    cache: 'no-store',
    ...options,
    headers: { origin, ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

let cookie = '';
try {
  const signup = await json('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Cabinet Age', email, password }),
  });
  if (signup.response.status !== 200) fail('sign-up', { status: signup.response.status, error: signup.data.error });
  cookie = signup.response.headers.getSetCookie?.()?.[0]?.split(';')?.[0]
    || signup.response.headers.get('set-cookie')?.split(';')?.[0];
  if (!cookie) fail('session-cookie');
  pass('sign-up');

  const authHeaders = { cookie, 'content-type': 'application/json' };
  let patch = await json('/api/account/profile', {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ ageYears: 41 }),
  });
  if (patch.response.status !== 200 || patch.data.profile?.ageYears !== 41) fail('save-age', patch.data);
  pass('save-age', { ageYears: 41 });

  let me = await json('/api/account/me', { headers: { cookie } });
  if (me.data.profile?.ageYears !== 41) fail('reload-age', me.data);
  pass('reload-age');

  patch = await json('/api/account/profile', {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ ageYears: 42 }),
  });
  if (patch.data.profile?.ageYears !== 42) fail('edit-age');
  pass('edit-age');

  patch = await json('/api/account/profile', {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ ageYears: null }),
  });
  if (patch.data.profile?.ageYears != null) fail('clear-age');
  pass('clear-age');

  const bad = await json('/api/account/profile', {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ ageYears: 0 }),
  });
  if (bad.response.status !== 400) fail('reject-invalid', { status: bad.response.status });
  pass('reject-invalid');

  const page = await fetch(baseURL + '/account/', { headers: { cookie } });
  const html = await page.text();
  if (!html.includes('name="ageYears"')) fail('age-field-in-cabinet-html');
  pass('age-field-in-cabinet-html');

  const wm = await json('/api/account/license', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ key: 'VABES-FIXTURE-TEST-KEY-00000' }),
  });
  results.webmoon = {
    licenseActivation: me.data.features?.licenseActivation === true,
    postStatus: wm.response.status,
    error: wm.data.error || null,
  };
  if (me.data.features?.licenseActivation) {
    if (wm.response.status === 200) pass('webmoon-key-activation');
    else pass('webmoon-key-attempt', results.webmoon);
  } else {
    pass('webmoon-key-skipped-not-configured', results.webmoon);
  }

  results.ok = true;
} catch (error) {
  results.ok = false;
  results.error = error.message;
}

console.log(JSON.stringify(results, null, 2));
process.exit(results.ok ? 0 : 1);