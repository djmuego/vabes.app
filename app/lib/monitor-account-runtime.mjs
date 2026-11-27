import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { createAccountAuth } from './account-auth.mjs';
import { createAccountApi } from './account-api.mjs';
import { createAccountNodeHandler } from './account-node-handler.mjs';

let accountRuntimeFailureLogged = false;

export function resetAccountRuntimeFailureLogForTests() {
  accountRuntimeFailureLogged = false;
}

export function classifyAccountRuntimeError(error) {
  const msg = String(error?.message || error || '');
  if (/StatementSync|columns\(\)/i.test(msg)) return 'node-runtime-incompatible';
  if (error?.code === 'ERR_DLOPEN_FAILED') return 'native-module-load-failed';
  return 'account-init-failed';
}

function maskAccountRuntimeReason(code) {
  return String(code || 'account-init-failed').replace(/[^\w-]/g, '').slice(0, 40) || 'account-init-failed';
}

function localSecret(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = join(directory, 'auth-secret');
  if (!existsSync(file)) {
    try {
      const fd = openSync(file, 'wx', 0o600);
      try { writeSync(fd, randomBytes(48).toString('base64url')); }
      finally { closeSync(fd); }
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
    }
  }
  if (!lstatSync(file).isFile()) throw new TypeError('account secret must be a regular file');
  const secret = readFileSync(file, 'utf8').trim();
  if (secret.length < 32 || secret.length > 256) throw new TypeError('invalid account secret');
  return secret;
}

export async function createMonitorAccountRuntime({ dataDir, baseURL, secret, sendMail, license, log, localPassword = false } = {}) {
  try {
    if (typeof dataDir !== 'string' || !dataDir) throw new TypeError('account data directory required');
    const passwordOn = localPassword === true;
    const account = await createAccountAuth({
      databasePath: join(dataDir, 'accounts.sqlite'),
      secret: secret || localSecret(dataDir), baseURL, sendMail, localPassword: passwordOn,
    });
    const accountApi = createAccountApi({ auth: account.auth, profiles: account.profiles,
      baseURL, mailReady: account.mailReady, license, webmoonActions: license?.webmoonActions ?? null,
      accountDataDir: dataDir, localPassword: passwordOn });
    return { available: true, reason: null, handle: createAccountNodeHandler({ auth: account.auth, accountApi, baseURL, localPassword: passwordOn }),
      close: account.close };
  } catch (error) {
    const reason = classifyAccountRuntimeError(error);
    if (!accountRuntimeFailureLogged) {
      accountRuntimeFailureLogged = true;
      const line = `account runtime unavailable: ${maskAccountRuntimeReason(reason)}`;
      if (typeof log === 'function') log(line);
    }
    return {
      available: false,
      reason,
      async handle(_req, res) {
        res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end(JSON.stringify({ error: 'account-unavailable', reason }));
        return true;
      },
      close() {},
    };
  }
}