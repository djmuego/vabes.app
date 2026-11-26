/** When a loop is alive but the log is quiet, do not mark stuck before a scheduled sleep ends. */
const DEFAULT_STALE_MIN = 75;
const WAKE_GRACE_MIN = 15;

export function parseIdleSleepMinutes(line) {
  const m = String(line || '').match(/idle - sleeping (\d+) min/i);
  if (!m) return null;
  const minutes = Number(m[1]);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : null;
}

export function scheduledSilenceThresholdMinutes({ conf = {}, lastLine = '', state = '', idleBase = 30 } = {}) {
  const sleepMin = parseIdleSleepMinutes(lastLine);
  if (state === 'idle') {
    const planned = sleepMin
      ?? Number(conf.idlePauseMinutes)
      ?? Number(conf.idleBaseMinutes)
      ?? idleBase;
    return Math.max(DEFAULT_STALE_MIN, planned + WAKE_GRACE_MIN);
  }
  if (state === 'pause' && sleepMin != null) {
    return Math.max(DEFAULT_STALE_MIN, sleepMin + WAKE_GRACE_MIN);
  }
  return DEFAULT_STALE_MIN;
}

export function laneLogStaleMs({ conf, lastLine, state, logMtimeMs, nowMs, idleBase = 30 } = {}) {
  if (!Number.isFinite(logMtimeMs) || !Number.isFinite(nowMs)) return false;
  const thresholdMin = scheduledSilenceThresholdMinutes({ conf, lastLine, state, idleBase });
  return nowMs - logMtimeMs > thresholdMin * 60 * 1000;
}