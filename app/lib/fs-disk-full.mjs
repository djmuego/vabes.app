import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const DISK_FULL_USER_MESSAGE = 'нет места на диске';
export const DISK_WRITE_MIN_FREE_BYTES = 2 * 1024 ** 3;

/** @param {number|undefined|null} freeBytes */
export function guardDiskSpace(freeBytes) {
  if (typeof freeBytes === 'number' && Number.isFinite(freeBytes) && freeBytes >= 0 && freeBytes < DISK_WRITE_MIN_FREE_BYTES) {
    const e = new Error(DISK_FULL_USER_MESSAGE);
    e.code = 'DISK_FULL';
    throw e;
  }
}

export function isEnospcError(err) {
  if (!err || typeof err !== 'object') return false;
  return err.code === 'ENOSPC' || err.errno === -4064;
}

/** @param {unknown} err */
export function asDiskFullUserError(err) {
  if (!isEnospcError(err)) return err;
  const e = new Error(DISK_FULL_USER_MESSAGE);
  e.code = 'DISK_FULL';
  /** @type {any} */ (e).cause = err;
  return e;
}

/**
 * @param {string} file
 * @param {unknown} value
 * @param {{ mode?: number, freeBytes?: number }} [opts]
 */
export function writeJsonAtomicSync(file, value, opts = {}) {
  guardDiskSpace(opts.freeBytes);
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { encoding: 'utf8', mode: opts.mode ?? 0o600 });
    fs.renameSync(tmp, file);
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch { /* stale tmp */ }
    throw asDiskFullUserError(err);
  }
}