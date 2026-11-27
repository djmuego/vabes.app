import { diskStatusProjection, readDiskFree, reduceDiskAlerts } from './disk-guard.mjs';

const FIVE_MIN_MS = 5 * 60 * 1000;

/**
 * Async disk sampler for the status `disk` section (AUD-17 items 1–2).
 * @param {{ diskPath: string, now?: () => number, intervalMs?: number, readDiskFree?: typeof readDiskFree }} opts
 */
export function createMonitorDiskWatch(opts) {
  const diskPath = opts.diskPath;
  const now = opts.now ?? (() => Date.now());
  const intervalMs = opts.intervalMs ?? FIVE_MIN_MS;
  const read = opts.readDiskFree ?? readDiskFree;
  let state = { level: 'ok' };
  let pendingEvents = [];
  let lastSampleAt = 0;
  let refreshing = false;

  async function sample() {
    if (refreshing) return;
    refreshing = true;
    try {
      const raw = await read(diskPath);
      const at = now();
      const next = reduceDiskAlerts(state, { usedPct: raw.usedPct, at });
      state = {
        ...next,
        freeBytes: raw.freeBytes,
        totalBytes: raw.totalBytes,
        drive: diskPath,
      };
      lastSampleAt = at;
      if (next.event) {
        pendingEvents.push({
          event: next.event,
          level: next.level,
          freePct: next.freePct,
          usedPct: next.usedPct,
          at,
        });
      }
    } catch {
      /* keep last good sample */
    } finally {
      refreshing = false;
    }
  }

  let timer = null;
  function start() {
    if (timer) return () => clearInterval(timer);
    timer = setInterval(() => {
      void sample();
    }, intervalMs);
    if (timer.unref) timer.unref();
    void sample();
    return () => {
      clearInterval(timer);
      timer = null;
    };
  }

  return {
    start,
    sample,
    lastSampleAt: () => lastSampleAt,
    getStatus: () =>
      diskStatusProjection({
        drive: state.drive ?? diskPath,
        freeBytes: state.freeBytes,
        usedPct: state.usedPct,
        level: state.level,
        at: state.at ?? (lastSampleAt || null),
      }),
    drainFeedEvents() {
      const out = pendingEvents;
      pendingEvents = [];
      return out;
    },
  };
}

/** @param {{ event: string, level: string, freePct: number }} row */
export function diskFeedAlertFromEvent(row) {
  const level = row.event === 'alarm' ? 'red' : row.event === 'warn' ? 'orange' : 'gray';
  const free = typeof row.freePct === 'number' ? row.freePct.toFixed(1) : '?';
  const text =
    row.event === 'alarm'
      ? `диск: свободно ${free}% — аварийный порог, нужна уборка`
      : row.event === 'warn'
        ? `диск: свободно ${free}% — мало места`
        : `диск: свободно ${free}% — порог восстановлен`;
  return { level, text, action: null };
}