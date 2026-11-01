/** W103 display-wing pointer gesture classification (visual contract only). */

export const TAP_MAX_OFFSET_PX = 8;
export const TAP_MAX_MS = 350;
export const SWIPE_MIN_PATH_PX = 32;
export const SWIPE_MIN_MS = 100;
export const SWIPE_MAX_MS = 600;
export const SWIPE_CONTENT_SHIFT_PX = 12;

/**
 * @param {{ downX: number, downY: number, upX: number, upY: number, elapsedMs: number }} input
 * @returns {{ type: 'tap', part: 'wing-screen' } | null}
 */
export function classifyTap(input) {
  const { downX, downY, upX, upY, elapsedMs } = input;
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > TAP_MAX_MS) return null;
  const dist = Math.hypot(upX - downX, upY - downY);
  if (dist > TAP_MAX_OFFSET_PX) return null;
  return { type: 'tap', part: 'wing-screen' };
}

/**
 * @param {{ dx: number, dy: number, pathPx: number, elapsedMs: number }} input
 * @returns {{ type: 'swipe', part: 'wing-screen', direction: 'left'|'right'|'up'|'down' } | null}
 */
export function classifySwipe(input) {
  const { dx, dy, pathPx, elapsedMs } = input;
  if (!Number.isFinite(pathPx) || pathPx < SWIPE_MIN_PATH_PX) return null;
  if (!Number.isFinite(elapsedMs) || elapsedMs < SWIPE_MIN_MS || elapsedMs > SWIPE_MAX_MS) return null;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax === 0 && ay === 0) return null;
  let direction;
  if (ax >= ay) direction = dx < 0 ? 'left' : 'right';
  else direction = dy < 0 ? 'up' : 'down';
  return { type: 'swipe', part: 'wing-screen', direction };
}

/**
 * Command gestures never originate from pointer input.
 * @param {'tap'|'swipe'|'command'|string} gestureType
 * @returns {boolean}
 */
export function pointerMayEmitGesture(gestureType) {
  return gestureType === 'tap' || gestureType === 'swipe';
}
