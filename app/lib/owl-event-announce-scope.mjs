/** Event voice scope: important / all / off (voice module §c). Pure; no DOM. */

export const SPEAK_EVENTS_MODES = Object.freeze(['important', 'all', 'off']);

/** @param {{ speakEventsMode?: string, speakEvents?: boolean }} voice */
export function normalizeSpeakEventsMode(voice = {}) {
  const mode = voice.speakEventsMode;
  if (mode === 'off' || mode === 'important' || mode === 'all') return mode;
  if (voice.speakEvents === false) return 'off';
  return 'important';
}

/**
 * @param {{ mode?: string, importance?: number, kind?: string }} input
 */
export function shouldAnnounceEventVoice({ mode, importance, kind } = {}) {
  const m = SPEAK_EVENTS_MODES.includes(mode) ? mode : 'important';
  if (m === 'off') return false;
  if (m === 'all') return true;
  const imp = Number.isInteger(importance) ? importance : (kind === 'alert' ? 1 : 2);
  return imp <= 2;
}
