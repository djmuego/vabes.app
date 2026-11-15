/** Terminal/files panel poll backoff when the board is unreachable (AUD-11A item 5). */

export const TERMINAL_BACKOFF_MS = [1000, 2000, 5000, 10000];

/**
 * @param {number} failures consecutive failures
 */
export function terminalPollDelayMs(failures) {
  if (failures <= 0) return 260;
  const idx = Math.min(failures, TERMINAL_BACKOFF_MS.length) - 1;
  return TERMINAL_BACKOFF_MS[idx];
}