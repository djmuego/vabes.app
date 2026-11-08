/** BATCH-START-SMART-DEFAULTS — lane eligibility and default selection (pure; BATCH_UI embed). */

/** @deprecated Global key; use batchCapStorageKey(vendor, model) per BATCH_UI modelKey tuple. */
export const BATCH_CAP_STORAGE_KEY = 'batchControls.lastCap';

/** Matches BATCH_UI `modelKey(l) => JSON.stringify([l.vendor, l.model || ''])`. */
export function batchModelKey(vendor, model) {
  return JSON.stringify([vendor, model || '']);
}

export function batchCapStorageKey(vendor, model) {
  return `batchControls.lastCap:${batchModelKey(vendor, model)}`;
}

const BLOCKED_START_STATES = new Set(['hold', 'stuck', 'provider-limit', 'cap']);

/** Same rules as BATCH_UI safeStart in served app/index.html. */
export function isBatchStartEligible(lane) {
  const l = lane || {};
  return (
    !l.procAlive
    && l.power === 'down'
    && !l.guard
    && !l.providerLimit
    && !BLOCKED_START_STATES.has(l.state)
    && l.vendor !== 'claude'
  );
}

/** Lane numbers to pre-check when opening the batch start dialog. */
export function defaultBatchStartSelection(lanes, { visible = (rows) => rows } = {}) {
  const list = visible(Array.isArray(lanes) ? lanes : []);
  return list.filter(isBatchStartEligible).map((l) => l.n);
}

export function readRememberedBatchCap(stored, fallback = 30) {
  if (stored === null || stored === undefined || stored === '') return fallback;
  const n = Number(stored);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return n;
}

export function serializeRememberedBatchCap(value) {
  const n = Math.round(Number(value));
  if (!Number.isInteger(n) || n < 1) return null;
  return String(n);
}

export function readRememberedBatchCapForGroup(readAtKey, vendor, model, fallback = 30) {
  if (typeof readAtKey !== 'function') return fallback;
  return readRememberedBatchCap(readAtKey(batchCapStorageKey(vendor, model)), fallback);
}

/** Persist cap under each distinct provider/model pair in a multi-group batch action. */
export function persistRememberedBatchCapForGroups(writeAtKey, pairs, value) {
  const serialized = serializeRememberedBatchCap(value);
  if (!serialized || typeof writeAtKey !== 'function') return;
  const seen = new Set();
  for (const p of pairs || []) {
    const vendor = p?.vendor;
    if (!vendor) continue;
    const key = batchCapStorageKey(vendor, p.model);
    if (seen.has(key)) continue;
    seen.add(key);
    writeAtKey(key, serialized);
  }
}

/** One-line toast after a successful batch start/stop (RU/EN). */
export function batchActionToastMessage({ action, successCount, lang = 'ru' }) {
  const n = Number(successCount) || 0;
  if (n < 1) return '';
  if (lang === 'en') {
    if (action === 'start') return `Started ${n} run${n === 1 ? '' : 's'}`;
    if (action === 'stop') return `Stopped ${n} run${n === 1 ? '' : 's'}`;
    return `Updated ${n} run${n === 1 ? '' : 's'}`;
  }
  if (action === 'start') return `Запущено ${n} ${n === 1 ? 'цикл' : n < 5 ? 'цикла' : 'циклов'}`;
  if (action === 'stop') return `Остановлено ${n} ${n === 1 ? 'цикл' : n < 5 ? 'цикла' : 'циклов'}`;
  return `Обновлено ${n} ${n === 1 ? 'цикл' : n < 5 ? 'цикла' : 'циклов'}`;
}
