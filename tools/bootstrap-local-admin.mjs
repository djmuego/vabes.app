#!/usr/bin/env node
/**
 * Create or confirm local Vabes owner account (loopback only).
 * node tools/bootstrap-local-admin.mjs --email you@example.com --generate-password
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, closeSync, writeSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { createAccountAuth } from '../app/lib/account-auth.mjs';
import { writeOwnerEmails } from '../app/lib/account-owner-config.mjs';

const args = process.argv.slice(2);
function flag(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
}
const email = flag('--email');
let password = flag('--password');
const generate = args.includes('--generate-password');
const baseURL = flag('--base-url') || 'http://127.0.0.1:7090';

function resolveOwlDir() {
  if (process.env.VABES_OWL_DIR) return process.env.VABES_OWL_DIR;
  const local = join(homedir(), 'AppData', 'Local', 'Vabes', 'owl.json');
  if (existsSync(local)) {
    try {
      const cfg = JSON.parse(readFileSync(local, 'utf8'));
      if (cfg?.owlDir) return cfg.owlDir;
    } catch { /* ignore */ }
  }
  return join(homedir(), 'AppData', 'Local', 'Vabes');
}

function ensureSecret(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, 'auth-secret');
  if (!existsSync(file)) {
    const fd = openSync(file, 'wx', 0o600);
    try { writeSync(fd, randomBytes(48).toString('base64url')); }
    finally { closeSync(fd); }
  }
  return readFileSync(file, 'utf8').trim();
}

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: node tools/bootstrap-local-admin.mjs --email you@example.com [--password "..."] | --generate-password');
  process.exit(1);
}

if (generate || !password) password = randomBytes(18).toString('base64url');
if (password.length < 12) {
  console.error('Password must be at least 12 characters.');
  process.exit(1);
}

const dataDir = join(resolveOwlDir(), 'account');
mkdirSync(dataDir, { recursive: true, mode: 0o700 });
const secret = ensureSecret(dataDir);
const account = await createAccountAuth({ databasePath: join(dataDir, 'accounts.sqlite'), secret, baseURL });

async function post(path, body) {
  return account.auth.handler(new Request(baseURL + '/api/auth/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: baseURL },
    body: JSON.stringify(body),
  }));
}

try {
  const signup = await post('sign-up/email', { name: 'Владелец Vabes', email, password });
  if (signup.status === 200) {
    console.log('New owner account created.');
  } else {
    const signin = await post('sign-in/email', { email, password });
    if (signin.status !== 200) {
      console.error('Account exists; supplied password did not match. Use /account/ or reset DB.');
      console.error(await signup.text());
      process.exit(2);
    }
    console.log('Owner account already exists; password OK.');
  }
  const signin = await post('sign-in/email', { email, password });
  const cookie = signin.headers.get('set-cookie')?.split(';')[0];
  const session = await account.auth.api.getSession({ headers: new Headers(cookie ? { cookie } : {}) });
  if (session?.user?.id) {
    account.profiles.patch(session.user.id, {
      displayName: 'Владелец',
      locale: 'ru',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    });
  }
  writeOwnerEmails(dataDir, [email]);
  const credFile = join(dataDir, 'LOCAL-OWNER-ACCESS.txt');
  writeFileSync(
    credFile,
    [
      'Vabes local owner — save this file securely, then delete after changing password.',
      `Created: ${new Date().toISOString()}`,
      `Sign in: ${baseURL}/account/`,
      `Email: ${email}`,
      `Password: ${password}`,
      '',
      'In cabinet: block «Пароль входа» → set your own password.',
    ].join('\n'),
    { encoding: 'utf8', mode: 0o600 },
  );
} catch (error) {
  console.error(error);
  process.exit(2);
} finally {
  account.close();
}

console.log('');
console.log('=== Local Vabes owner (save now) ===');
console.log('Sign in:', `${baseURL}/account/`);
console.log('Email:', email);
console.log('Password:', password);
console.log('Then: «Пароль входа» in cabinet to set your own password.');
console.log('Also saved:', join(dataDir, 'LOCAL-OWNER-ACCESS.txt'));
console.log('====================================');