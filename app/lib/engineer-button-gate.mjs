/** Main engineer button eligibility (Vabes only; no synthetic events). */

export const ENGINEER_BUTTON_VISIBLE_MS = 2000;
export const ENGINEER_BUTTON_COOLDOWN_MS = 120_000;

const ELIGIBLE_EVENT_TYPES = new Set(['ARCHITECT DECISION', 'HANDOFF']);

/**
 * @param {{
 *   owlId: string,
 *   workActive: boolean,
 *   eventType: string,
 *   synthetic?: boolean,
 *   nowMs: number,
 *   lastShownAtMs: number | null,
 * }} input
 */
export function mayShowEngineerButton(input) {
  const {
    owlId,
    workActive,
    eventType,
    synthetic = false,
    nowMs,
    lastShownAtMs,
  } = input;
  if (owlId !== 'vabes') return false;
  if (!workActive) return false;
  if (synthetic) return false;
  if (!ELIGIBLE_EVENT_TYPES.has(String(eventType ?? '').trim())) return false;
  if (lastShownAtMs != null && nowMs - lastShownAtMs < ENGINEER_BUTTON_COOLDOWN_MS) {
    return false;
  }
  return true;
}
