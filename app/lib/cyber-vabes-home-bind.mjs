import { applyCyberVabesBoardLine } from './cyber-vabes-puppet-dispatch.mjs';
import { CYBER_BOARD_LINE_EVENT } from './cyber-vabes-status-feed.mjs';

/**
 * Browser-side: listen for dashboard feed lines and drive the cyber puppet.
 * @param {{ play: Function, isBusy?: Function }} puppet
 * @param {() => boolean} [getQuietMode]
 * @returns {() => void} detach
 */
export function attachCyberHomeBoardListener(puppet, getQuietMode) {
  let dead = false;
  const handler = (ev) => {
    if (dead || !puppet) return;
    const line = ev?.detail?.line;
    const quietMode =
      typeof getQuietMode === 'function'
        ? getQuietMode()
        : !!ev?.detail?.quietMode;
    applyCyberVabesBoardLine(puppet, { line, quietMode });
  };
  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener(CYBER_BOARD_LINE_EVENT, handler);
  }
  return () => {
    dead = true;
    if (typeof globalThis.removeEventListener === 'function') {
      globalThis.removeEventListener(CYBER_BOARD_LINE_EVENT, handler);
    }
  };
}
