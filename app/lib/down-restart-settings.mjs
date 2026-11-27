import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_DOWN_RESTART_SETTINGS } from './down-restart-policy.mjs';

export function createDownRestartSettings({ file, fileDefaults, now = () => Date.now() }) {
  const base = {
    ...DEFAULT_DOWN_RESTART_SETTINGS,
    ...(fileDefaults && typeof fileDefaults === 'object' ? fileDefaults : {}),
  };
  const readSaved = () => {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
      if (parsed && typeof parsed.enabled === 'boolean') {
        return { enabled: parsed.enabled, source: 'saved', savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null };
      }
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    return { enabled: base.enabled, source: 'default', savedAt: null };
  };
  const effectiveSettings = () => ({ ...base, enabled: readSaved().enabled });
  const publicStatus = () => readSaved();
  const configure = (input) => {
    if (!input || typeof input !== 'object' || typeof input.enabled !== 'boolean') {
      return { ok: false, errorCode: 'invalid-enabled', downRestart: publicStatus() };
    }
    const temp = `${file}.${process.pid}.${crypto.randomBytes(5).toString('hex')}.tmp`;
    const payload = { version: 1, enabled: input.enabled, savedAt: new Date(now()).toISOString() };
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(temp, JSON.stringify(payload, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(temp, file);
    } catch {
      try { fs.unlinkSync(temp); } catch {}
      return { ok: false, errorCode: 'settings-write-error', downRestart: publicStatus() };
    }
    return { ok: true, downRestart: publicStatus() };
  };
  return { effectiveSettings, publicStatus, configure };
}