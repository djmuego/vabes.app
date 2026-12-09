/**
 * Pure reload decision for board restarts and client build changes.
 */

const IDLE_RELOAD_MS = 60_000;

/**
 * @param {{
 *   startedChanged: boolean,
 *   buildChanged: boolean,
 *   busy?: boolean,
 *   draft?: boolean,
 *   terminalFocus?: boolean,
 *   idleMs?: number,
 * }} input
 * @returns {{ action: 'none'|'resync'|'bar'|'reload', kind?: string }}
 */
export function decideReload(input) {
  const {
    startedChanged = false,
    buildChanged = false,
    busy = false,
    draft = false,
    terminalFocus = false,
    idleMs = Infinity,
  } = input;

  if (buildChanged) {
    const blocked = busy || draft || terminalFocus || idleMs < IDLE_RELOAD_MS;
    return blocked
      ? { action: 'bar', kind: 'clientBuild' }
      : { action: 'reload', kind: 'clientBuild' };
  }
  if (startedChanged) return { action: 'resync', kind: 'started' };
  return { action: 'none' };
}

export { IDLE_RELOAD_MS };