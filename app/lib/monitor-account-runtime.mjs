import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { createAccountAuth } from './account-auth.mjs';
import { createAccountApi } from './account-api.mjs';
import { createAccountNodeHandler } from './account-node-handler.mjs';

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

export async function createMonitorAccountRuntime({ dataDir, baseURL, secret, sendMail, license } = {}) {
  try {
    if (typeof dataDir !== 'string' || !dataDir) throw new TypeError('account data directory required');
    const account = await createAccountAuth({
      databasePath: join(dataDir, 'accounts.sqlite'),
      secret: secret || localSecret(dataDir), baseURL, sendMail,
    });
    const accountApi = createAccountApi({ auth: account.auth, profiles: account.profiles,
      baseURL, mailReady: account.mailReady, license });
    return { available: true, handle: createAccountNodeHandler({ auth: account.auth, accountApi, baseURL }),
      close: account.close };
  } catch {
    return {
      available: false,
      async handle(_req, res) {
        res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end(JSON.stringify({ error: 'account-unavailable' }));
        return true;
      },
      close() {},
    };
  }
}
