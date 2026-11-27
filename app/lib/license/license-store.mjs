import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function writeJsonAtomic(file, value) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally {
    try { fs.unlinkSync(tmp); } catch {}
  }
}

/**
 * @param {string} owlDir
 */
export function createLicenseStore(owlDir) {
  const licenseDir = path.join(owlDir, 'license');
  const stateFile = path.join(licenseDir, 'state.json');
  const tokenFile = path.join(licenseDir, 'entitlement.jwt');

  return {
    paths: { licenseDir, stateFile, tokenFile },
    load() {
      let token = null;
      let state = { highestTimeSeenSec: null, lastRefresh: null };
      try {
        if (fs.existsSync(tokenFile)) {
          const raw = fs.readFileSync(tokenFile, 'utf8');
          try {
            const json = JSON.parse(raw);
            token = typeof json.compact === 'string' ? json.compact : raw.trim() || null;
          } catch {
            token = raw.trim() || null;
          }
        }
      } catch {}
      try {
        if (fs.existsSync(stateFile)) {
          const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
          if (parsed && typeof parsed === 'object') state = { ...state, ...parsed };
        }
      } catch {}
      return { token, state };
    },
    saveToken(compact) {
      if (typeof compact !== 'string' || !compact) throw new TypeError('token required');
      writeJsonAtomic(tokenFile, { v: 1, compact, updatedAt: new Date().toISOString() });
      return { ok: true };
    },
    saveState(patch) {
      const cur = this.load().state;
      const next = { ...cur, ...patch };
      writeJsonAtomic(stateFile, { v: 1, ...next });
      return next;
    },
    readTokenCompact() {
      const { token } = this.load();
      if (typeof token === 'string') return token;
      try {
        const raw = fs.readFileSync(tokenFile, 'utf8');
        const json = JSON.parse(raw);
        return typeof json.compact === 'string' ? json.compact : null;
      } catch {
        return null;
      }
    },
    clearToken() {
      try { if (fs.existsSync(tokenFile)) fs.unlinkSync(tokenFile); } catch {}
      return { ok: true };
    },
  };
}