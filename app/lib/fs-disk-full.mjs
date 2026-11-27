export const DISK_FULL_USER_MESSAGE = 'нет места на диске';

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