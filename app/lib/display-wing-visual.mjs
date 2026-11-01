/** W103 display-wing opacity, flash and content shift timing. */

import {
  WING_SCREEN_IDLE_OPACITY,
  WING_SCREEN_ACTIVE_OPACITY,
  GESTURE_FLASH_MS,
  GESTURE_RETURN_MS,
  COMMAND_PULSE_MS,
} from './display-wing-rig.mjs';
import { SWIPE_CONTENT_SHIFT_PX } from './display-wing-gesture.mjs';

/**
 * @returns {{
 *   trigger: (type: 'tap'|'swipe'|'command', nowMs: number, swipeDirection?: string) => void,
 *   sample: (nowMs: number, opts?: { workActive?: boolean }) => {
 *     wingScreenOpacity: number,
 *     contentTranslateX: number,
 *     commandPulse: boolean,
 *   },
 * }}
 */
export function createDisplayWingVisualState() {
  let activeUntil = 0;
  let flashUntil = 0;
  let commandPulseUntil = 0;
  let contentShiftX = 0;

  return {
    trigger(type, nowMs, swipeDirection) {
      if (!Number.isFinite(nowMs)) return;
      if (type === 'command') {
        commandPulseUntil = nowMs + COMMAND_PULSE_MS;
      }
      flashUntil = nowMs + GESTURE_FLASH_MS;
      activeUntil = nowMs + GESTURE_RETURN_MS;
      if (type === 'swipe' && swipeDirection === 'left') {
        contentShiftX = -SWIPE_CONTENT_SHIFT_PX;
      } else if (type === 'swipe' && swipeDirection === 'right') {
        contentShiftX = SWIPE_CONTENT_SHIFT_PX;
      } else if (type !== 'swipe') {
        contentShiftX = 0;
      }
    },
    sample(nowMs, opts = {}) {
      const workActive = opts.workActive === true;
      const inGesture = nowMs < activeUntil;
      const flash = nowMs < flashUntil;
      const commandPulse = nowMs < commandPulseUntil;
      const bright = flash || inGesture || commandPulse;
      const wingScreenOpacity =
        bright || workActive ? WING_SCREEN_ACTIVE_OPACITY : WING_SCREEN_IDLE_OPACITY;
      const contentTranslateX = inGesture ? contentShiftX : 0;
      return { wingScreenOpacity, contentTranslateX, commandPulse };
    },
  };
}
