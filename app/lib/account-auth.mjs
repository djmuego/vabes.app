import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { createAccountProfileStore } from './account-profile-store.mjs';

export async function createAccountAuth({ databasePath, secret, baseURL, sendMail, localPassword = false } = {}) {
  if (typeof databasePath !== 'string' || !databasePath) throw new TypeError('account database path required');
  if (typeof secret !== 'string' || secret.length < 32) throw new TypeError('account secret must contain at least 32 characters');
  const origin = new URL(baseURL);
  if (origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw new TypeError('account base URL must be an origin');
  if (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname))) {
    throw new TypeError('account authentication requires HTTPS or local loopback');
  }
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(databasePath);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  if (databasePath !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  const mailReady = typeof sendMail === 'function';
  const auth = betterAuth({
    database: db,
    secret,
    baseURL: origin.origin,
    trustedOrigins: [origin.origin],
    emailAndPassword: {
      enabled: localPassword === true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      requireEmailVerification: mailReady,
      autoSignIn: !mailReady,
      revokeSessionsOnPasswordReset: true,
      ...(mailReady ? { sendResetPassword: async ({ user, url }) => sendMail({ kind: 'password-reset', to: user.email, url }) } : {}),
    },
    ...(mailReady ? { emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      sendVerificationEmail: async ({ user, url }) => sendMail({ kind: 'email-verification', to: user.email, url }),
    } } : {}),
    session: { expiresIn: 7 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
    rateLimit: { enabled: true, storage: 'database' },
    advanced: { database: { validateSchema: false }, ipAddress: { ipAddressHeaders: ['x-vabes-client-ip'] } },
  });
  try {
    const migration = await getMigrations(auth.options);
    await migration.runMigrations();
    const profiles = createAccountProfileStore(db);
    return { auth, db, profiles, mailReady, close: () => db.close() };
  } catch (error) {
    db.close();
    throw error;
  }
}
