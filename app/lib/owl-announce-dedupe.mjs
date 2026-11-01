/** Ten-minute duplicate chat announce window (W91-INTEGRATION-ANNOUNCE). Pure; no DOM. */

export const DEFAULT_ANNOUNCE_DEDUPE_MS = 10 * 60 * 1000;

/**
 * @param {{ lastAnnounce: number, lastAnnounceText: string }} state
 * @returns {{ accept: boolean, msg: string }}
 */
export function prepareAnnounceAccept(state, message, now, windowMs = DEFAULT_ANNOUNCE_DEDUPE_MS) {
  const msg = String(message ?? '').trim();
  if (!msg) return { accept: false, msg: '' };
  if (msg === state.lastAnnounceText && now - state.lastAnnounce < windowMs) {
    return { accept: false, msg };
  }
  state.lastAnnounceText = msg;
  state.lastAnnounce = now;
  return { accept: true, msg };
}
