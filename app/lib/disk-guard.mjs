import fs from 'node:fs/promises';
import path from 'node:path';

/** @typedef {'ok'|'warn'|'alarm'} DiskAlertLevel */
/** @typedef {'warn'|'alarm'|'clear'} DiskAlertEvent */

/**
 * @param {string} diskPath — file or folder used to pick the volume (e.g. `D:\\project\\vabes.app`)
 * @returns {Promise<{ freeBytes: number, totalBytes: number, usedPct: number }>}
 */
export async function readDiskFree(diskPath) {
  const resolved = path.resolve(diskPath);
  const parsed = path.parse(resolved);
  const root = parsed.root || `${parsed.dir}\\`;
  const probe = root.endsWith('\\') ? root : `${root}\\`;
  const s = await fs.statfs(probe);
  const freeBytes = Number(s.bavail) * Number(s.bsize);
  const totalBytes = Number(s.blocks) * Number(s.bsize);
  const usedPct = totalBytes > 0 ? +((1 - freeBytes / totalBytes) * 100).toFixed(2) : 0;
  return { freeBytes, totalBytes, usedPct };
}

/**
 * Thresholds apply to **free** space percent. One event per level crossing; 1 % hysteresis on recovery.
 * @param {{ level?: DiskAlertLevel, lastEventAt?: number|null }} prev
 * @param {{ usedPct: number, at?: number }} sample
 * @param {{ warnFreePct?: number, alarmFreePct?: number, hysteresisPct?: number }} [opts]
 */
export function reduceDiskAlerts(prev, sample, opts = {}) {
  const warnFree = opts.warnFreePct ?? 10;
  const alarmFree = opts.alarmFreePct ?? 5;
  const hyst = opts.hysteresisPct ?? 1;
  const freePct = +(100 - (sample.usedPct ?? 0)).toFixed(2);
  const prevLevel = prev?.level ?? 'ok';
  const nextLevel = nextDiskLevel(freePct, prevLevel, warnFree, alarmFree, hyst);
  const event = transitionEvent(prevLevel, nextLevel);
  return {
    level: nextLevel,
    freePct,
    usedPct: sample.usedPct,
    at: sample.at ?? Date.now(),
    event,
  };
}

/** @param {{ drive?: string, usedPct?: number, freeBytes?: number, freeGb?: number, level?: DiskAlertLevel, at?: number }} state */
export function diskStatusProjection(state) {
  const usedPct = state.usedPct ?? 0;
  const freeGb = state.freeGb != null
    ? +state.freeGb
    : state.freeBytes != null
      ? +(state.freeBytes / 2 ** 30).toFixed(1)
      : null;
  return {
    drive: state.drive ?? null,
    freeGb,
    usedPct,
    level: state.level ?? 'ok',
    at: state.at ?? null,
  };
}

/** @param {number} freePct @param {DiskAlertLevel} prevLevel */
function nextDiskLevel(freePct, prevLevel, warnFree, alarmFree, hyst) {
  if (prevLevel === 'ok') {
    if (freePct < alarmFree) return 'alarm';
    if (freePct < warnFree) return 'warn';
    return 'ok';
  }
  if (prevLevel === 'warn') {
    if (freePct < alarmFree) return 'alarm';
    if (freePct >= warnFree + hyst) return 'ok';
    return 'warn';
  }
  if (freePct >= warnFree + hyst) return 'ok';
  if (freePct >= alarmFree + hyst) return 'warn';
  return 'alarm';
}

/** @param {DiskAlertLevel} from @param {DiskAlertLevel} to @returns {DiskAlertEvent|null} */
function transitionEvent(from, to) {
  if (from === to) return null;
  if (to === 'ok') return 'clear';
  if (to === 'alarm') return 'alarm';
  return 'warn';
}