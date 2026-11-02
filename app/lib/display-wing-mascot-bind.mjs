/** Production binding: hologram wing-screen pointer + BOARD feed → display-wing runtime. */

import { createDisplayWingRuntime } from './display-wing-runtime.mjs';
import { parseDisplayWingBoardLine } from './display-wing-board-parse.mjs';

export const DISPLAY_WING_BOARD_EVENT = 'vabes-board-line';

/**
 * @param {{
 *   wingScreenPart: { addEventListener: Function, removeEventListener: Function, setAttribute?: Function },
 *   runtime: ReturnType<typeof createDisplayWingRuntime>,
 *   getWorkActive?: () => boolean,
 *   owlId?: string,
 *   eventTarget?: { addEventListener: Function, removeEventListener: Function },
 *   boardEventName?: string,
 *   now?: () => number,
 * }} options
 * @returns {() => void}
 */
export function attachDisplayWingProductionBinding(options) {
  const {
    wingScreenPart,
    runtime,
    getWorkActive = () => false,
    owlId = 'vabes',
    eventTarget = globalThis,
    boardEventName = DISPLAY_WING_BOARD_EVENT,
    now = () => performance.now(),
  } = options;
  if (!wingScreenPart || !runtime) return () => {};

  if (typeof wingScreenPart.setAttribute === 'function') {
    wingScreenPart.setAttribute('style', 'pointer-events:auto');
  }

  let pointerSeq = 0;
  const onPointerDown = (event) => {
    if (event.button !== 0) return;
    runtime.onPointerDown(event.clientX, event.clientY, now());
  };
  const onPointerUp = (event) => {
    pointerSeq += 1;
    runtime.onPointerUp(event.clientX, event.clientY, now(), `prod-ptr-${pointerSeq}`);
  };

  wingScreenPart.addEventListener('pointerdown', onPointerDown);
  wingScreenPart.addEventListener('pointerup', onPointerUp);

  const onBoardLine = (event) => {
    const line = event?.detail?.line ?? event?.detail?.text ?? '';
    const parsed = parseDisplayWingBoardLine(String(line));
    if (!parsed) return;
    runtime.onBoardEvent({
      owlId,
      workActive: getWorkActive() === true,
      eventType: parsed.eventType,
      synthetic: event?.detail?.synthetic === true,
      eventId: parsed.eventId,
      nowMs: now(),
    });
  };

  eventTarget.addEventListener(boardEventName, onBoardLine);

  return () => {
    wingScreenPart.removeEventListener('pointerdown', onPointerDown);
    wingScreenPart.removeEventListener('pointerup', onPointerUp);
    eventTarget.removeEventListener(boardEventName, onBoardLine);
  };
}

export { createDisplayWingRuntime };
