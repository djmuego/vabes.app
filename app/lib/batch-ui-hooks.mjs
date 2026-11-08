/** Call-site helpers for BATCH_UI embed (app/index.html). Pure; index wires these in a follow-up claim. */
import {
  isBatchStartEligible,
  defaultBatchStartSelection,
  readRememberedBatchCapForGroup,
  persistRememberedBatchCapForGroups,
  batchActionToastMessage,
  batchModelKey,
} from './batch-start-defaults.mjs';

/** Drop-in replacement for BATCH_UI `safeStart`. */
export function batchUiSafeStart(lane) {
  return isBatchStartEligible(lane);
}

/** Lane numbers to pre-check when opening the batch dialog (respects current filters). */
export function batchUiDefaultSelectedNs(lanes, visibleFn) {
  return defaultBatchStartSelection(lanes, { visible: visibleFn });
}

/**
 * Prefill #batchCap from local storage for the active model filter or first visible vendor row.
 * @param {{ modelFilter: string, vendorFilter: string, lanes: object[], visibleFn: () => object[], readAtKey: (key: string) => string | null, fallback?: number }} opts
 */
export function batchUiCapPrefillValue({ modelFilter, vendorFilter, lanes, visibleFn, readAtKey, fallback = 30 }) {
  if (typeof readAtKey !== 'function') return fallback;
  if (modelFilter) {
    try {
      const [vendor, model] = JSON.parse(modelFilter);
      return readRememberedBatchCapForGroup(readAtKey, vendor, model, fallback);
    } catch {
      return fallback;
    }
  }
  const rows = typeof visibleFn === 'function' ? visibleFn() : [];
  const vendor = vendorFilter || rows[0]?.vendor;
  if (!vendor) return fallback;
  const row = rows.find((l) => l.vendor === vendor) || lanes.find((l) => l.vendor === vendor);
  if (!row) return fallback;
  return readRememberedBatchCapForGroup(readAtKey, row.vendor, row.model, fallback);
}

/** Remember cap under each provider/model pair in the selection (matches BATCH_UI modelKey). */
export function batchUiPersistCap({ selectedLanes, capValue, writeAtKey }) {
  const pairs = (selectedLanes || []).map((l) => ({ vendor: l.vendor, model: l.model }));
  persistRememberedBatchCapForGroups(writeAtKey, pairs, capValue);
}

/**
 * After a successful batch start/stop: toast one line and schedule dialog close.
 * @returns {{ show: boolean, message: string, closeDelayMs: number }}
 */
export function batchUiSuccessUx({ action, successCount, lang = 'ru' }) {
  const message = batchActionToastMessage({ action, successCount, lang });
  if (!message) return { show: false, message: '', closeDelayMs: 0 };
  return { show: true, message, closeDelayMs: 1500 };
}

export function batchUiModelKey(vendor, model) {
  return batchModelKey(vendor, model);
}
